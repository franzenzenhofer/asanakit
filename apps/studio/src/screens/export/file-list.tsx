import type { JSX } from 'preact';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { useExport, type FileOffer } from './use-export.js';

/** Files to choose from, each made when somebody asks for it. */
export const FileList = ({ offers }: { readonly offers: readonly FileOffer[] }): JSX.Element => {
  const { isBusy, message, save } = useExport(offers);
  return (
    <div class="files" aria-busy={isBusy}>
      <ul class="file-list">
        {offers.map((offer) => (
          <li key={offer.label}>
            {offer.note !== undefined && <p>{offer.note}</p>}
            <Button onClick={() => save(offer)} busy={isBusy}>{offer.label}</Button>
          </li>
        ))}
      </ul>
      <MessagePlace message={message} />
    </div>
  );
};
