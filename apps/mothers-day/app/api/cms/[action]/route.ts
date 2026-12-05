import { getSite } from "@bbr/ui";
import { cmsSignInRoutes } from "@bbr/ui/signin";

// Emailed-link sign-in for the editing screen (bre/shared/cms-journal/007).
export const { GET, POST } = cmsSignInRoutes({ siteName: getSite("mothers-day").name });
