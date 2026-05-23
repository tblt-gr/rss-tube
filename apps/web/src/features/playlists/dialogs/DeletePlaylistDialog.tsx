import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDeletePlaylist } from '@/api/playlists'
import { useToastStore } from '@/stores/toast-store'
import { Dialog } from '@/components/ui/dialog/Dialog'
import styles from './PlaylistDialog.module.css'

interface DeletePlaylistDialogProps {
  playlist: { slug: string; name: string }
  onClose: () => void
}

export function DeletePlaylistDialog({ playlist, onClose }: DeletePlaylistDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isPending } = useDeletePlaylist()
  const push = useToastStore((s) => s.push)

  const handleDelete = () => {
    mutate(playlist.slug, {
      onSuccess: () => {
        push(t('toast.playlistDeleted'))
        onClose()
        navigate('/')
      },
      onError: () => push(t('common.error'), 'error'),
    })
  }

  return (
    <Dialog
      title={t('deletePlaylistDialog.title')}
      onClose={onClose}
      dialogClassName={styles.playlistDialog}
      disableEscapeWhenPending={isPending}
      buttons={[
        { label: t('common.cancel'), onClick: onClose, variant: 'ghost' },
        {
          label: isPending ? t('common.deleting') : t('common.delete'),
          onClick: handleDelete,
          variant: 'danger',
          disabled: isPending,
        },
      ]}
    >
      <p className={styles.deleteConfirmText}>
        {t('deletePlaylistDialog.confirm', { name: playlist.name })}
      </p>
    </Dialog>
  )
}
