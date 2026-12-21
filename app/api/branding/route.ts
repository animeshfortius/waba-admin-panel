import { GET as adminBrandingGET } from "@/app/api/admin/branding/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return adminBrandingGET(req);
}