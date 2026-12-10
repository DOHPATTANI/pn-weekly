import { createPnLedgerDeployment } from "../../../tools/pn-single-owner/ledger-deployment.mjs";

Deno.serve(createPnLedgerDeployment((key: string) => Deno.env.get(key)));
