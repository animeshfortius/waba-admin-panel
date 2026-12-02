import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTenantContext, getOwnerWhere } from "@/lib/tenant-auth";

const META_VERSION = "v21.0";

function mapCategoryToMetaVertical(rawCategory?: string): string {
  const v = String(rawCategory || "OTHER").trim().toUpperCase();
  if (!v || v === "OTHER" || v === "OTHER_BUSINESS") return "OTHER";
  if (v.includes("HOTEL") || v.includes("LODGING")) return "HOTEL";
  if (v.includes("PROF") || v.includes("SERVICE")) return "PROF_SERVICES";
  if (v.includes("RETAIL") || v.includes("SHOP")) return "RETAIL";
  if (v.includes("AUTO")) return "AUTOMOTIVE";
  if (v.includes("ENTERTAIN")) return "ENTERTAINMENT";
  if (v.includes("FINANCE") || v.includes("BANK")) return "FINANCE";
  if (v.includes("EDU")) return "EDUCATION";
  if (v.includes("BEAUTY") || v.includes("COSMETIC") || v.includes("CARE")) return "BEAUTY";
  if (v.includes("RESTAURANT") || v.includes("FOOD")) return "RESTAURANT";
  return v;
}

async function uploadBase64ImageToMetaHandle(
  dataUrl: string,
  accessToken: string,
  appId?: string
): Promise<{ handle?: string; error?: any }> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return { error: "Invalid base64 image format" };
  }

  const mimeType = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, "base64");
  const targetAppId =
    (appId && appId.trim()) ||
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_FB_APP_ID ||
    "1920311502273206";

  const createSessionRes = await fetch(
    `https://graph.facebook.com/${META_VERSION}/${targetAppId}/uploads?file_length=${buffer.length}&file_type=${encodeURIComponent(
      mimeType
    )}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const sessionData = await createSessionRes.json();
  if (!createSessionRes.ok || !sessionData?.id) {
    return { error: sessionData };
  }

  const uploadSessionId = String(sessionData.id);
  const uploadRes = await fetch(
    `https://graph.facebook.com/${META_VERSION}/${uploadSessionId}`,
    {
      method: "POST",
      headers: {
        Authorization: `OAuth ${accessToken}`,
        file_offset: "0",
        "Content-Type": mimeType,
      },
      body: buffer,
    }
  );

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData?.h) {
    return { error: uploadData };
  }

  return { handle: String(uploadData.h) };
}

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Channel ID is required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const channel = await prisma.wabaAccount.findFirst({
      where: { id, ...ownerWhere },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Channel not found or access denied" },
        { status: 404 }
      );
    }

    let metaProfile = {
      displayName: channel.displayName || "",
      description: channel.description || "",
      email: channel.email || "",
      address: channel.address || "",
      website: channel.website || "",
      category: channel.category || "PROFESSIONAL_SERVICES",
      profilePicture: channel.profilePicture || "",
    };

    if (
      channel.accessToken &&
      !channel.accessToken.startsWith("mock_token") &&
      channel.phoneNumberId
    ) {
      try {
        const cleanPhoneId = channel.phoneNumberId.replace("PHONE_", "").trim();
        const metaRes = await fetch(
          `https://graph.facebook.com/${META_VERSION}/${cleanPhoneId}/whatsapp_business_profile?fields=about,address,description,email,websites,vertical,profile_picture_url`,
          {
            headers: { Authorization: `Bearer ${channel.accessToken.trim()}` },
            cache: "no-store",
          }
        );
        const metaData = await metaRes.json();

        const p = metaData?.data?.[0] || metaData;
        if (p && !p.error) {
          metaProfile = {
            displayName: channel.displayName || "",
            description:
              p.about || p.description || channel.description || "",
            email: p.email || channel.email || "",
            address: p.address || channel.address || "",
            website:
              (Array.isArray(p.websites) ? p.websites[0] : p.websites) ||
              channel.website ||
              "",
            category:
              p.vertical === "PROF_SERVICES"
                ? "PROFESSIONAL_SERVICES"
                : p.vertical || channel.category || "PROFESSIONAL_SERVICES",
            profilePicture:
              p.profile_picture_url || channel.profilePicture || "",
          };
        }
      } catch (err) {
        console.error("Error fetching profile from Meta:", err);
      }
    }

    return NextResponse.json({ success: true, data: metaProfile });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) {
      return NextResponse.json(
        { error: "Unauthorized session" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const id = String(body?.id || "").trim();
    const {
      displayName,
      description,
      email,
      address,
      website,
      category,
      profilePicture,
      appId,
    } = body;

    if (!id) {
      return NextResponse.json(
        { error: "Channel ID is required" },
        { status: 400 }
      );
    }

    const ownerWhere = getOwnerWhere(tenant);
    const channel = await prisma.wabaAccount.findFirst({
      where: { id, ...ownerWhere },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Channel not found or access denied" },
        { status: 404 }
      );
    }

    const nextDescription =
      description !== undefined ? description : channel.description || "";
    const nextEmail = email !== undefined ? email : channel.email || "";
    const nextAddress = address !== undefined ? address : channel.address || "";
    const nextWebsite = website !== undefined ? website : channel.website || "";
    const nextCategory = category || channel.category || "PROFESSIONAL_SERVICES";
    const nextProfilePicture =
      profilePicture !== undefined
        ? profilePicture
        : channel.profilePicture || "";

    let metaSyncSuccess = false;
    let metaErrorResponse: any = null;
    let metaProfilePictureUrl: string | null = null;

    if (
      channel.accessToken &&
      !channel.accessToken.startsWith("mock_token") &&
      channel.phoneNumberId
    ) {
      try {
        const token = channel.accessToken.trim();
        const cleanPhoneId = channel.phoneNumberId.replace("PHONE_", "").trim();
        const formattedVertical = mapCategoryToMetaVertical(nextCategory);

        const payload: Record<string, any> = {
          messaging_product: "whatsapp",
          about: String(nextDescription || "Business Profile").slice(0, 139),
          address: String(nextAddress || "").slice(0, 256),
          description: String(nextDescription || "").slice(0, 512),
          email: String(nextEmail || "").slice(0, 128),
          websites: nextWebsite ? [String(nextWebsite).trim()] : [],
          vertical: formattedVertical,
        };

        if (nextProfilePicture) {
          if (String(nextProfilePicture).startsWith("data:image")) {
            const uploaded = await uploadBase64ImageToMetaHandle(
              String(nextProfilePicture),
              token,
              appId
            );
            if (uploaded.handle) {
              payload.profile_picture_handle = uploaded.handle;
            } else {
              metaErrorResponse = {
                step: "profile_picture_upload",
                detail: uploaded.error,
              };
            }
          } else if (/^https?:\/\//i.test(String(nextProfilePicture).trim())) {
            payload.profile_picture_url = String(nextProfilePicture).trim();
          }
        }

        const metaRes = await fetch(
          `https://graph.facebook.com/${META_VERSION}/${cleanPhoneId}/whatsapp_business_profile`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }
        );

        const metaResult = await metaRes.json();
        if (metaRes.ok && (metaResult.success || !metaResult.error)) {
          metaSyncSuccess = true;
          metaErrorResponse = null;

          try {
            const refreshRes = await fetch(
              `https://graph.facebook.com/${META_VERSION}/${cleanPhoneId}/whatsapp_business_profile?fields=profile_picture_url,vertical,about,address,description,email,websites`,
              {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
              }
            );
            const refreshData = await refreshRes.json();
            const refreshed = refreshData?.data?.[0] || refreshData;
            if (refreshed?.profile_picture_url) {
              metaProfilePictureUrl = String(refreshed.profile_picture_url);
            }
          } catch {
            // Ignore secondary refresh failure
          }
        } else {
          metaErrorResponse = metaResult;
          console.error("Meta Profile Sync Error:", metaResult);
        }
      } catch (metaErr: any) {
        metaErrorResponse = { message: metaErr?.message || "Network error" };
        console.error("Meta Profile Sync Exception:", metaErr);
      }
    } else {
      metaErrorResponse = {
        message: "Missing or mock accessToken / phoneNumberId on WABA channel",
      };
    }

    const dbProfilePicture =
      metaProfilePictureUrl ||
      (String(nextProfilePicture).startsWith("data:image")
        ? channel.profilePicture || ""
        : nextProfilePicture);

    const updatedChannel = await prisma.wabaAccount.update({
      where: { id: channel.id },
      data: {
        displayName: displayName || channel.displayName,
        description: nextDescription,
        email: nextEmail,
        address: nextAddress,
        website: nextWebsite,
        category: nextCategory,
        profilePicture: dbProfilePicture,
      },
    });

    return NextResponse.json({
      success: true,
      metaSynced: metaSyncSuccess,
      metaError: metaErrorResponse,
      data: {
        ...updatedChannel,
        profilePicture: metaProfilePictureUrl || updatedChannel.profilePicture,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}