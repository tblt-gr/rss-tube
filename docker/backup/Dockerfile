FROM postgres:18-alpine@sha256:160c9d77c84f677c94b26bd4756374f9e5a482a2d225b727776e4d8ad864bf58
# A new named volume copies the mode of the directory it covers, so dumps stay owner-only
RUN mkdir -m 0700 /backups
COPY --chmod=0755 scripts/backup-loop.sh /usr/local/bin/backup-loop.sh
ENTRYPOINT ["/usr/local/bin/backup-loop.sh"]
