import { LookupForm, LookupResult, useWalletLookup } from './WalletLookup.jsx';

// For tests: the lookup form and its result together (the page puts them in different places).
export default function WalletSearch({ rows = [], allRows = [], yt = null, ...props }) {
  const lookup = useWalletLookup({ rows, allRows, yt });
  return <><LookupForm lookup={lookup} /><LookupResult lookup={lookup} rows={rows} yt={yt} {...props} /></>;
}
