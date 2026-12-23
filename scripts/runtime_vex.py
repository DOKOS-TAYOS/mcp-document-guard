"""Generate a CI-only OpenVEX statement after verifying the exact runtime image."""

import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile
import tempfile
from typing import Any


# The 22 rootfs diff IDs of the linux/amd64 child of the reviewed OCI index:
# sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe.
# Hash the newline-joined IDs (without a trailing newline). A base change
# invalidates this evidence, even if the package version remains unchanged.
BASE_LAYER_COUNT = 22
BASE_LAYERS_HASH = "104672894eff9cc8ce4aa903a3f7c4e5479ef1d8d624465c5b54b1c05e4cd6af"
LIBC_VERSION = "2.41-12+deb13u6"
REVIEW_UNTIL = dt.date(2027, 1, 23)
LOCALE_PROBE = r"""
#include <locale.h>
#include <stdio.h>

int main(void) {
    const char *names[] = {"yi_US", "yi_US.CP1255", "yi_US.cp1255",
                           "yi_US.CP1258", "yi_US.cp1258"};
    if (!setlocale(LC_CTYPE, "C")) return 1;
    for (unsigned int i = 0; i < sizeof(names) / sizeof(names[0]); ++i) {
        if (setlocale(LC_CTYPE, names[i])) {
            fprintf(stderr, "Unexpected supported locale: %s\n", names[i]);
            return 1;
        }
    }
    return 0;
}
"""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def validate_image(image: dict[str, Any], image_id: str, today: dt.date) -> None:
    require(today < REVIEW_UNTIL, "Locale VEX review period has expired")
    require(
        re.fullmatch(r"sha256:[0-9a-f]{64}", image_id) is not None,
        "Expected an immutable Docker image ID",
    )
    require(image["Id"] == image_id, "Image ID mismatch")
    require(image["Os"] == "linux" and image["Architecture"] == "amd64", "Unreviewed platform")
    layers = image["RootFS"]["Layers"]
    fingerprint = hashlib.sha256("\n".join(layers[:BASE_LAYER_COUNT]).encode()).hexdigest()
    require(
        len(layers) >= BASE_LAYER_COUNT and fingerprint == BASE_LAYERS_HASH,
        "Unreviewed base layers",
    )
    config = image["Config"]
    require(config.get("User") == "65532:65532", "Unexpected runtime user")
    require(not config.get("Volumes"), "Unexpected image volumes")
    for entry in config.get("Env") or []:
        key, _, value = entry.partition("=")
        require(
            key not in {"LOCPATH", "GCONV_PATH", "LD_PRELOAD", "LD_LIBRARY_PATH"},
            f"Unexpected runtime environment: {key}",
        )
        if key == "LANG" or key == "LANGUAGE" or key.startswith("LC_"):
            require(value in {"C", "C.UTF-8", "POSIX"}, f"Unexpected locale environment: {key}")


def validate_rootfs(archive: tarfile.TarFile) -> None:
    status = None
    for member in archive:
        path = PurePosixPath(member.name.lstrip("/"))
        parts = tuple(part.lower() for part in path.parts)
        require(
            not any(re.match(r"^yi_us(?:[.@_-]|$)", part) for part in parts),
            "Yiddish locale found",
        )
        require(
            not any(
                part.startswith("locale-archive") or part in {"locale.alias", "localedef"}
                for part in parts
            ),
            "Locale data or tooling found",
        )
        require(
            parts[:3] not in {("usr", "lib", "locale"), ("usr", "share", "i18n")},
            "System locale directory found",
        )
        if parts[:4] == ("var", "lib", "dpkg", "status.d"):
            require(
                len(parts) != 5 or parts[4] not in {"locales", "locales-all", "libc-l10n"},
                "Locale package found",
            )
        if path == PurePosixPath("var/lib/dpkg/status.d/libc6"):
            require(member.isfile() and status is None, "Unexpected libc6 package metadata")
            stream = archive.extractfile(member)
            if stream is None:
                raise ValueError("Missing libc6 package metadata")
            with stream:
                status = stream.read().decode("utf-8").splitlines()
    expected = ("Package: libc6", f"Version: {LIBC_VERSION}", "Architecture: amd64")
    require(
        status is not None and all(field in status for field in expected),
        "Unreviewed libc6 version or architecture",
    )


def run(*args: str) -> str:
    return subprocess.check_output(args, text=True).strip()


def verify_runtime(image_id: str) -> None:
    with tempfile.TemporaryDirectory() as directory:
        rootfs = Path(directory) / "rootfs.tar"
        container = run("docker", "create", image_id)
        try:
            run("docker", "export", "--output", str(rootfs), container)
            with tarfile.open(rootfs) as archive:
                validate_rootfs(archive)
        finally:
            run("docker", "rm", container)
        source = Path(directory) / "locale-probe.c"
        binary = Path(directory) / "locale-probe"
        source.write_text(LOCALE_PROBE, encoding="utf-8")
        run("cc", "-std=c17", "-Wall", "-Wextra", "-Werror", str(source), "-o", str(binary))
        run(
            "docker", "run", "--rm", "--network", "none", "--read-only",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--mount", f"type=bind,source={binary},target=/locale-probe,readonly",
            "--entrypoint", "/locale-probe", image_id,
        )


def document(image_id: str, timestamp: dt.datetime) -> dict[str, Any]:
    return {
        "@context": "https://openvex.dev/ns/v0.2.0",
        "@id": (
            "https://github.com/DOKOS-TAYOS/mcp-document-guard/security/vex/cve-2026-146838/"
            + image_id.removeprefix("sha256:")
        ),
        "author": "MCP Document Guard maintainers",
        "timestamp": timestamp.isoformat(),
        "version": 1,
        "statements": [{
            "vulnerability": {"name": "CVE-2026-146838"},
            "products": [{"@id": "pkg:deb/debian/libc6@2.41-12%2Bdeb13u6?arch=amd64"}],
            "status": "not_affected",
            "justification": "vulnerable_code_not_in_execute_path",
            "impact_statement": (
                f"CI-only statement for {image_id}: the reviewed base and final rootfs lack "
                "the affected locale and locale generation tools; native setlocale probes reject "
                "the affected locale names. CP1255 and CP1258 gconv modules remain installed. "
                "Applies only to the documented non-root, read-only deployment with no custom "
                f"locale data or overrides. Review before {REVIEW_UNTIL}."
            ),
        }],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image_id")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        timestamp = dt.datetime.now(dt.timezone.utc)
        image = json.loads(run("docker", "image", "inspect", args.image_id))[0]
        validate_image(image, args.image_id, timestamp.date())
        verify_runtime(args.image_id)
        with args.output.open("x", encoding="utf-8") as output:
            json.dump(document(args.image_id, timestamp), output, indent=2)
            output.write("\n")
        print(f"CVE-2026-146838 locale evidence verified for {args.image_id}; review before {REVIEW_UNTIL}.")
    except (ValueError, KeyError, TypeError, IndexError, OSError, subprocess.SubprocessError, tarfile.TarError) as error:
        raise SystemExit(f"No VEX generated: {error}") from error


if __name__ == "__main__":
    main()
