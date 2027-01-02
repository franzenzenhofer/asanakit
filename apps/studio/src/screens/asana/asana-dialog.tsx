import type { JSX } from 'preact';
import { lookFrom, type Look } from '../../engine/angles.js';
import { pageOf, type KnownRoute } from '../../router.js';
import { Dialog } from '../../ui/dialog.js';
import { Figure } from '../../ui/figure.js';
import { AsanaExport } from '../export/asana-export.js';
import { SaveTo } from '../save/save-to.js';
import type { Saving } from '../save/use-saving.js';
import { ShareDialog } from '../share/share-dialog.js';
import { useCloseDialog } from '../use-close-dialog.js';
import type { OpenAsana } from './open-asana.js';

/** The asana, or a dialog over it. */
export type AsanaRoute = Extract<KnownRoute, { readonly page: 'asana' | 'asana-save' | 'asana-share' | 'asana-export' }>;

interface AsanaDialogProps {
  readonly route: AsanaRoute;
  readonly asana: OpenAsana;
  readonly look: Look;
  readonly saving: Saving;
}

/** What the address opens over the asana. Save and Share take the asana itself, and Export makes pictures of what is seen. */
export const AsanaDialog = ({ route, asana: { view, origin, source }, look, saving }: AsanaDialogProps): JSX.Element | null => {
  const { page, id } = route;
  const { pose, pose: { name } } = view;
  const close = useCloseDialog({ isOpen: page !== 'asana', parent: { page: 'asana', id } });
  if (page === 'asana') return null;
  if (page === 'asana-save') return <SaveTo view={view} origin={origin} saving={saving} onClose={close} onSaved={close} />;
  if (page === 'asana-share') {
    return <ShareDialog name={name} source={source} onClose={close}><Figure view={view} place="tile" caption="beside" sideKey /></ShareDialog>;
  }
  const seen = { ...view, camera: lookFrom(pose.camera, look).camera };
  return (
    <Dialog title={pageOf(route).title} onClose={close}>
      <h3 class="share-name">{name}</h3>
      <Figure view={seen} place="tile" caption="beside" sideKey />
      <AsanaExport view={seen} source={source} />
    </Dialog>
  );
};
