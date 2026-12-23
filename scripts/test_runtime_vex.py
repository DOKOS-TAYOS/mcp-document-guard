"""Negative tests for the CI-only locale VEX evidence gate."""

import copy
import datetime as dt
import hashlib
import io
import tarfile
import unittest
from unittest.mock import patch

import runtime_vex as vex


class RuntimeVexTests(unittest.TestCase):
    image_id = "sha256:" + "a" * 64
    today = dt.date(2026, 12, 23)
    layers = ["sha256:" + "b" * 64] * vex.BASE_LAYER_COUNT
    image = {
        "Id": image_id,
        "Os": "linux",
        "Architecture": "amd64",
        "RootFS": {"Layers": layers},
        "Config": {"User": "65532:65532", "Env": ["NODE_ENV=production"]},
    }
    status = b"Package: libc6\nVersion: 2.41-12+deb13u6\nArchitecture: amd64\n"

    def validate(self, image: dict, today: dt.date = today) -> None:
        with patch.object(vex, "BASE_LAYERS_HASH", hashlib.sha256("\n".join(self.layers).encode()).hexdigest()):
            vex.validate_image(image, self.image_id, today)

    def check_rootfs(self, files: dict[str, bytes]) -> None:
        buffer = io.BytesIO()
        with tarfile.open(fileobj=buffer, mode="w") as archive:
            for name, payload in files.items():
                member = tarfile.TarInfo(name)
                member.size = len(payload)
                archive.addfile(member, io.BytesIO(payload))
        buffer.seek(0)
        with tarfile.open(fileobj=buffer) as archive:
            vex.validate_rootfs(archive)

    def test_reviewed_image(self) -> None:
        self.validate(self.image)
        self.check_rootfs({"var/lib/dpkg/status.d/libc6": self.status, "usr/lib/x86_64-linux-gnu/gconv/CP1255.so": b""})

    def test_unreviewed_image(self) -> None:
        changes = [
            ("Architecture", "arm64"), ("Id", "sha256:" + "c" * 64),
            ("RootFS", {"Layers": self.layers[1:]}),
            ("RootFS", {"Layers": ["sha256:" + "c" * 64] + self.layers[1:]}),
            ("Config", {"User": "0"}),
        ]
        for key, value in changes:
            with self.subTest(key=key, value=value):
                with self.assertRaises(ValueError):
                    self.validate({**self.image, key: value})
        for entry in ("LOCPATH=/app", "GCONV_PATH=/app", "LD_PRELOAD=/app/x.so", "LANG=yi_US", "LC_CTYPE=yi_US"):
            with self.subTest(entry=entry):
                image = copy.deepcopy(self.image)
                image["Config"]["Env"].append(entry)
                with self.assertRaises(ValueError):
                    self.validate(image)
        with self.assertRaises(ValueError):
            self.validate(self.image, vex.REVIEW_UNTIL)

    def test_unreviewed_rootfs(self) -> None:
        for name in ("usr/lib/locale/locale-archive", "app/yi_US.CP1255/LC_CTYPE", "usr/bin/localedef", "usr/share/i18n/SUPPORTED", "etc/locale.alias", "var/lib/dpkg/status.d/locales"):
            with self.subTest(name=name):
                with self.assertRaises(ValueError):
                    self.check_rootfs({"var/lib/dpkg/status.d/libc6": self.status, name: b""})
        with self.assertRaises(ValueError):
            self.check_rootfs({"var/lib/dpkg/status.d/libc6": self.status.replace(b"deb13u6", b"deb13u7")})
        with self.assertRaises(ValueError):
            self.check_rootfs({})

    def test_statement_scope(self) -> None:
        document = vex.document(self.image_id, dt.datetime(2026, 12, 23, tzinfo=dt.timezone.utc))
        [statement] = document["statements"]
        self.assertIn(self.image_id, statement["impact_statement"])
        self.assertEqual(statement["vulnerability"]["name"], "CVE-2026-146838")
        self.assertEqual(statement["products"], [{"@id": "pkg:deb/debian/libc6@2.41-12%2Bdeb13u6?arch=amd64"}])
        self.assertEqual(statement["status"], "not_affected")


if __name__ == "__main__":
    unittest.main()
