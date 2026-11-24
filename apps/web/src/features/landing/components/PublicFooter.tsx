import { feesPageEnabled } from "../api/public-flags";
import { Footer } from "./Footer";

// The footer every public page uses. Reads the `pages.fees` switch on the server and fails closed, so the
// Fees link appears only while the page is switched on (Doc 2 s7).
export async function PublicFooter() {
  return <Footer showFees={await feesPageEnabled()} />;
}
