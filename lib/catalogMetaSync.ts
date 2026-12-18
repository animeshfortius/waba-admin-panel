const GRAPH_API_VERSION =
  process.env.META_GRAPH_API_VERSION?.trim() ||
  process.env.META_GRAPH_VERSION?.trim() ||
  "v27.0";

export interface ParsedCatalogRow {
  retailerId: string;
  title: string;
  description?: string;
  link?: string;
  imageUrl?: string;
  price: number;
  salePrice?: number | null;
  currency?: string;
  condition?: string;
  availability?: string;
  status?: string;
  visibility?: string;
  brand?: string;
  contentId?: string;
  category?: string;
  color?: string;
  gender?: string;
  material?: string;
  pattern?: string;
  size?: string;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): "\t" | "," {
  const tabCount = splitDelimitedLine(headerLine, "\t").length;
  const commaCount = splitDelimitedLine(headerLine, ",").length;
  return tabCount > commaCount ? "\t" : ",";
}

export function parseCatalogCsvOrTsv(rawContent: string): ParsedCatalogRow[] {
  const normalizedContent = rawContent.replace(/^\uFEFF/, "");
  const lines = normalizedContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedLine(lines[0], delimiter).map((h) =>
    h.replace(/^\uFEFF/, "").toLowerCase().replace(/\s+/g, "_")
  );

  const rows: ParsedCatalogRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedLine(lines[i], delimiter);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] ?? "";
    });

    const title = (record.title || record.name || "").trim();
    if (!title) continue;

    const rawPrice = (record.price || "0").replace(/[^0-9.]/g, "");
    const parsedPrice = Number(rawPrice);
    const rawSalePrice = (record.sale_price || record.saleprice || "").replace(
      /[^0-9.]/g,
      ""
    );

    const retailerId = (
      record.retailer_id ||
      record.id ||
      record.content_id ||
      record.sku ||
      `SKU_${Date.now()}_${i}`
    ).trim();

    const statusLower = (record.status || "active").trim().toLowerCase();
    const visibilityLower = (record.visibility || "").trim().toLowerCase();
    const isHidden = statusLower === "hidden" || visibilityLower === "hidden";

    rows.push({
      retailerId,
      title,
      description: record.description?.trim() || undefined,
      link: (record.link || record.url || "").trim() || undefined,
      imageUrl:
        (record.image_url || record.image_link || record.media || "").trim() ||
        undefined,
      price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
      salePrice:
        rawSalePrice && Number.isFinite(Number(rawSalePrice))
          ? Number(rawSalePrice)
          : null,
      currency: (record.currency || "INR").trim().toUpperCase() || "INR",
      condition: (record.condition || "new").trim().toLowerCase() || "new",
      availability:
        (record.availability || "in stock").trim().toLowerCase() || "in stock",
      status: isHidden ? "hidden" : statusLower,
      visibility: isHidden ? "hidden" : "published",
      brand: record.brand?.trim() || undefined,
      contentId: (record.content_id || retailerId).trim(),
      category:
        (
          record.category ||
          record.fb_product_category ||
          record.google_product_category ||
          ""
        ).trim() || undefined,
      color: record.color?.trim() || undefined,
      gender: record.gender?.trim() || undefined,
      material: record.material?.trim() || undefined,
      pattern: record.pattern?.trim() || undefined,
      size: record.size?.trim() || undefined,
    });
  }

  return rows;
}

export async function fetchMetaCatalogsForWaba(params: {
  wabaId: string;
  accessToken: string;
}) {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
    params.wabaId
  )}/product_catalogs?fields=id,name,vertical`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json?.error?.message || "Failed to fetch product catalogs from Meta."
    );
  }

  return Array.isArray(json?.data) ? json.data : [];
}

export async function syncItemsToMetaCatalog(params: {
  metaCatalogId: string;
  accessToken: string;
  currency: string;
  items: ParsedCatalogRow[];
  method?: "UPDATE" | "DELETE";
}) {
  if (!Array.isArray(params.items) || params.items.length === 0) {
    return { handles: [], skipped: true };
  }

  const requests = params.items.map((item) => {
    const reqMethod =
      params.method === "DELETE" || item.status === "archived"
        ? "DELETE"
        : "UPDATE";

    if (reqMethod === "DELETE") {
      return {
        method: "DELETE",
        retailer_id: item.retailerId,
      };
    }

    const effectiveAmount =
      item.salePrice !== null &&
      item.salePrice !== undefined &&
      item.salePrice > 0
        ? item.salePrice
        : item.price;

    const currency = (
      item.currency ||
      params.currency ||
      "INR"
    )
      .trim()
      .toUpperCase();
    const availabilityLower = (item.availability || "").toLowerCase();
    const isOutOfStock =
      availabilityLower === "out_of_stock" ||
      availabilityLower === "out of stock";
    const isHidden =
      (item.status || "").toLowerCase() === "hidden" ||
      (item.visibility || "").toLowerCase() === "hidden";

    const rawCat = (item.category || "").trim();
    const validMetaCat =
      rawCat &&
      rawCat.toLowerCase() !== "other" &&
      rawCat.toLowerCase() !== "none"
        ? rawCat
        : undefined;

    return {
      method: "UPDATE",
      retailer_id: item.retailerId,
      data: {
        name: item.title,
        description: item.description || item.title,
        ...(item.link ? { url: item.link } : {}),
        ...(item.imageUrl && /^https?:\/\//i.test(item.imageUrl)
          ? { image_url: item.imageUrl }
          : {}),
        condition: (item.condition || "new").toLowerCase(),
        availability: isOutOfStock ? "out of stock" : "in stock",
        visibility: isHidden ? "hidden" : "published",
        price: `${Math.round((Number.isFinite(effectiveAmount) ? effectiveAmount : 0) * 100)} ${currency}`,
        ...(item.brand ? { brand: item.brand } : {}),
        ...(validMetaCat
          ? {
              fb_product_category: validMetaCat,
              google_product_category: validMetaCat,
            }
          : {}),
        ...(item.color ? { color: item.color } : {}),
        ...(item.gender ? { gender: item.gender } : {}),
        ...(item.material ? { material: item.material } : {}),
        ...(item.pattern ? { pattern: item.pattern } : {}),
        ...(item.size ? { size: item.size } : {}),
      },
    };
  });

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
    params.metaCatalogId
  )}/items_batch`;

  const batchSize = 500;
  const responses: Array<Record<string, unknown>> = [];

  for (let i = 0; i < requests.length; i += batchSize) {
    const chunk = requests.slice(i, i + batchSize);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        item_type: "PRODUCT_ITEM",
        allow_upsert: true,
        requests: chunk,
      }),
      signal: AbortSignal.timeout(25000),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        json?.error?.message || "Meta Catalog items_batch sync failed."
      );
    }
    responses.push(json);
  }

  return responses.length === 1 ? responses[0] : { batches: responses };
}