import { GET as adminBrandingGET } from "@/app/api/admin/branding/route";

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!url.searchParams.has("public")) {
    url.searchParams.set("public", "1");
  }
  return adminBrandingGET(new Request(url.toString(), req));
}