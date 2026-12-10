import { createRouteHandler } from "uploadthing/next";
import { ourFileRouter } from "./core";

// v7 menggunakan createRouteHandler (bukan createNextRouteHandler)
export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
});
