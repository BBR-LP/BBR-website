import { makeRouteHandler } from "@keystatic/next/route-handler";
import { withEmailSignIn } from "@bbr/ui/signin";
import config from "../../../../keystatic.config";

// Keystatic's own routes, with sign-in, refresh and log-out going through the emailed link (bre/shared/cms-journal/007).
export const { POST, GET } = withEmailSignIn(makeRouteHandler({ config }));
