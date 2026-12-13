FROM node:26.15.0-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f AS base
# Refresh affected Debian packages in the build stage.
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        apt libapt-pkg6.0 perl-base libpam-modules libpam-modules-bin \
        libpam-runtime libpam0g libpcre2-8-0 libzstd1 zlib1g \
        bsdutils libblkid1 libc-bin libc6 libmount1 libsmartcols1 libuuid1 mount util-linux \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' apt)" ge 2.6.2 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' perl-base)" ge 5.36.0-7+deb12u4 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libpam0g)" ge 1.5.2-6+deb12u3 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libpcre2-8-0)" ge 10.42-1+deb12u2 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libzstd1)" ge 1.5.4+dfsg2-5+deb12u1 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' zlib1g)" ge 1:1.2.13.dfsg-1+deb12u1 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' util-linux)" ge 2.38.1-5+deb12u4 \
    && dpkg --compare-versions "$(dpkg-query -W -f='${Version}' libc6)" ge 2.36-9+deb12u15 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
RUN npm ci --omit=dev

# The runtime needs Node and production dependencies, not build tools or a shell.
FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS runtime
WORKDIR /app
ENV NODE_ENV=production BIND_HOST=0.0.0.0 PORT=3000
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY LICENSE THIRD_PARTY_LICENSES.md ./
USER 65532:65532
EXPOSE 3000
CMD ["dist/main.js"]
