import { handleSchedule } from "@vercel/schedules";
import { checkAlerts } from "@/services/alerts";
import { settleTrades } from "@/services/trades";

/** Keeps everyone's alerts and trades up to date while nobody is looking. On Vercel only its scheduler can call this. */
const run = handleSchedule(async () => {
    await checkAlerts();
    await settleTrades();
});

// Other hosts would leave this route open to anyone.
export const POST = (req: Request) => (process.env.VERCEL ? run(req) : new Response(null, { status: 404 }));
