import { Button } from './ui/Button';
import { FullPageError } from './ui/FullPageError';

export function PageError() {
  return (
    <FullPageError title="The dashboard stopped working">
      <p>Reload the page to reconnect to the live feed.</p>
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </FullPageError>
  );
}
