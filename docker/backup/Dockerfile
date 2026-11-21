FROM postgres:16-alpine@sha256:57c72fd2a128e416c7fcc499958864df5301e940bca0a56f58fddf30ffc07777
# A new named volume copies the mode of the directory it covers, so dumps stay owner-only
RUN mkdir -m 0700 /backups
COPY --chmod=0755 scripts/backup-loop.sh /usr/local/bin/backup-loop.sh
ENTRYPOINT ["/usr/local/bin/backup-loop.sh"]
