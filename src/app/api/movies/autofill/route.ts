import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";

interface AutofillMovieSuggestion {
  title: string;
  originalTitle: string;
  director: string;
  cast: string;
  durationMinutes: number;
  genre: string;
  rating: string;
  synopsis: string;
  posterUrl: string;
}

const HEADERS = {
  "User-Agent": "CineAlhambraLaGarriga/1.0 (portfolio)",
};

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function cleanWikiTitle(raw: string): string {
  return raw
    .replace(/\s*\(pel·lícula.*\)$/i, "")
    .replace(/\s*\(película.*\)$/i, "")
    .replace(/\s*\(\d{4}\s*film\)$/i, "")
    .trim();
}

function trimSynopsis(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 360) return cleaned;
  const sliced = cleaned.slice(0, 360);
  const lastDot = sliced.lastIndexOf(".");
  return lastDot > 120 ? sliced.slice(0, lastDot + 1) : `${sliced.trim()}...`;
}

async function lookupWikipediaAndWikidata(
  query: string
): Promise<Partial<AutofillMovieSuggestion>> {
  const result: Partial<AutofillMovieSuggestion> = {};

  type WikiSearchRes = {
    query?: { search?: Array<{ title: string }> };
  };
  type WikiPageRes = {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          extract?: string;
          thumbnail?: { source?: string };
          original?: { source?: string };
          pageprops?: { wikibase_item?: string };
        }
      >;
    };
  };

  let wikiLang: "ca" | "es" = "ca";
  let wikiTitle: string | undefined;

  // Primer provem Viquipèdia en català; si no apareix, provem en castellà
  for (const attempt of [
    { lang: "ca" as const, term: `${query} pel·lícula` },
    { lang: "ca" as const, term: query },
    { lang: "es" as const, term: `${query} película` },
    { lang: "es" as const, term: query },
  ]) {
    const search = await fetchJson<WikiSearchRes>(
      `https://${attempt.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(attempt.term)}&format=json&srlimit=3`
    );
    const hit = search?.query?.search?.[0]?.title;
    if (hit) {
      wikiLang = attempt.lang;
      wikiTitle = hit;
      break;
    }
  }

  let qid: string | undefined;
  if (wikiTitle) {
    const info = await fetchJson<WikiPageRes>(
      `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=pageprops|extracts|pageimages&exintro=1&explaintext=1&piprop=original|thumbnail&pilicense=any&pithumbsize=500&titles=${encodeURIComponent(wikiTitle)}&format=json`
    );
    const page = info?.query?.pages
      ? Object.values(info.query.pages)[0]
      : undefined;

    if (page) {
      result.title = cleanWikiTitle(page.title ?? query);
      if (page.extract && wikiLang === "ca") {
        result.synopsis = trimSynopsis(page.extract);
      }
      if (page.thumbnail?.source || page.original?.source) {
        result.posterUrl =
          page.thumbnail?.source ?? page.original?.source ?? "";
      }
      qid = page.pageprops?.wikibase_item;
    }
  }

  if (qid) {
    type WikidataEntityRes = {
      entities?: Record<
        string,
        {
          labels?: {
            ca?: { value?: string };
            en?: { value?: string };
            es?: { value?: string };
          };
          sitelinks?: {
            cawiki?: { title?: string };
            enwiki?: { title?: string };
          };
          claims?: Record<
            string,
            Array<{
              mainsnak?: {
                datavalue?: {
                  value?: { id?: string; amount?: string };
                };
              };
            }>
          >;
        }
      >;
    };

    const wd = await fetchJson<WikidataEntityRes>(
      `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`
    );
    const entity = wd?.entities?.[qid];
    if (entity) {
      if (entity.labels?.ca?.value) {
        result.title = entity.labels.ca.value;
      }
      if (entity.labels?.en?.value) {
        result.originalTitle = entity.labels.en.value;
      }

      // Si vam trobar la fitxa per castellà però existeix article en català, agafem la sinopsi catalana
      if (!result.synopsis && entity.sitelinks?.cawiki?.title) {
        const caInfo = await fetchJson<WikiPageRes>(
          `https://ca.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1&piprop=thumbnail&pilicense=any&pithumbsize=500&titles=${encodeURIComponent(entity.sitelinks.cawiki.title)}&format=json`
        );
        const caPage = caInfo?.query?.pages
          ? Object.values(caInfo.query.pages)[0]
          : undefined;
        if (caPage?.extract) {
          result.synopsis = trimSynopsis(caPage.extract);
        }
        if (!result.posterUrl && caPage?.thumbnail?.source) {
          result.posterUrl = caPage.thumbnail.source;
        }
      }

      const rawDur =
        entity.claims?.P2047?.[0]?.mainsnak?.datavalue?.value?.amount;
      if (rawDur) {
        const mins = Math.round(Math.abs(Number(rawDur)));
        if (Number.isFinite(mins) && mins >= 30 && mins <= 400) {
          result.durationMinutes = mins;
        }
      }

      const dirIds = (entity.claims?.P57 ?? [])
        .slice(0, 2)
        .map((c) => c.mainsnak?.datavalue?.value?.id)
        .filter((id): id is string => Boolean(id));

      const castIds = (entity.claims?.P161 ?? [])
        .slice(0, 4)
        .map((c) => c.mainsnak?.datavalue?.value?.id)
        .filter((id): id is string => Boolean(id));

      const genreIds = (entity.claims?.P136 ?? [])
        .slice(0, 2)
        .map((c) => c.mainsnak?.datavalue?.value?.id)
        .filter((id): id is string => Boolean(id));

      const allIds = Array.from(new Set([...dirIds, ...castIds, ...genreIds]));
      if (allIds.length > 0) {
        type LabelsRes = {
          entities?: Record<
            string,
            {
              labels?: {
                ca?: { value?: string };
                mul?: { value?: string };
                es?: { value?: string };
                en?: { value?: string };
              };
            }
          >;
        };
        const labelsRes = await fetchJson<LabelsRes>(
          `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${allIds.join("|")}&props=labels&languages=ca|mul|es|en&format=json`
        );
        const getLabel = (id: string) => {
          const item = labelsRes?.entities?.[id];
          return (
            item?.labels?.ca?.value ??
            item?.labels?.mul?.value ??
            item?.labels?.es?.value ??
            item?.labels?.en?.value ??
            ""
          );
        };

        const directors = dirIds.map(getLabel).filter(Boolean);
        const actors = castIds.map(getLabel).filter(Boolean);
        const genres = genreIds.map(getLabel).filter(Boolean);

        if (directors.length > 0) result.director = directors.join(", ");
        if (actors.length > 0) result.cast = actors.join(", ");
        if (genres.length > 0) {
          result.genre = genres
            .map((g) => g.charAt(0).toUpperCase() + g.slice(1))
            .join(" / ");
        }
      }

      if (!result.posterUrl && entity.sitelinks?.enwiki?.title) {
        const enInfo = await fetchJson<WikiPageRes>(
          `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail|original&pilicense=any&pithumbsize=500&titles=${encodeURIComponent(entity.sitelinks.enwiki.title)}&format=json`
        );
        const enPage = enInfo?.query?.pages
          ? Object.values(enInfo.query.pages)[0]
          : undefined;
        if (enPage?.thumbnail?.source || enPage?.original?.source) {
          result.posterUrl =
            enPage.thumbnail?.source ?? enPage.original?.source ?? "";
        }
      }
    }
  }

  return result;
}

async function lookupWithGemini(
  query: string,
  apiKey: string
): Promise<Partial<AutofillMovieSuggestion> | null> {
  try {
    const prompt = `Retorna NOMÉS un objecte JSON vàlid (sense markdown) amb la fitxa cinematogràfica real en català de la pel·lícula "${query}":
{
  "title": "Títol oficial en català o a les sales",
  "originalTitle": "Títol original i any, ex: Vertigo (1958)",
  "director": "Director o directora",
  "cast": "3 o 4 intèrprets principals separats per coma",
  "durationMinutes": 120,
  "genre": "Gènere principal en català",
  "rating": "TP o +7 o +12 o +16 o +18",
  "synopsis": "Sinopsi breu i atractiva de 2-3 frases en català"
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(9000),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    return JSON.parse(rawText) as Partial<AutofillMovieSuggestion>;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const query = String(body.title ?? "").trim();

    if (!query || query.length < 2) {
      return NextResponse.json(
        { error: "Escriu el títol d'una pel·lícula per autocompletar." },
        { status: 400 }
      );
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    const [wikiData, aiData] = await Promise.all([
      lookupWikipediaAndWikidata(query),
      geminiKey ? lookupWithGemini(query, geminiKey) : Promise.resolve(null),
    ]);

    const suggestion: AutofillMovieSuggestion = {
      title: aiData?.title || wikiData.title || query,
      originalTitle: aiData?.originalTitle || wikiData.originalTitle || "",
      director: aiData?.director || wikiData.director || "",
      cast: aiData?.cast || wikiData.cast || "",
      durationMinutes:
        typeof aiData?.durationMinutes === "number" &&
        aiData.durationMinutes >= 30
          ? Math.round(aiData.durationMinutes)
          : (wikiData.durationMinutes ?? 110),
      genre: aiData?.genre || wikiData.genre || "Cinema",
      rating: aiData?.rating || "+12",
      synopsis: aiData?.synopsis || wikiData.synopsis || "",
      posterUrl: wikiData.posterUrl || "",
    };

    const hasUsefulData = Boolean(
      suggestion.director || suggestion.synopsis || suggestion.cast
    );

    if (!hasUsefulData) {
      return NextResponse.json(
        {
          error:
            "No s'han trobat dades automàtiques per a aquest títol. Pots omplir els camps manualment.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      suggestion,
      source: aiData ? "gemini+viquipedia" : "viquipedia+wikidata",
    });
  } catch (error) {
    console.error("POST /api/movies/autofill error:", error);
    return NextResponse.json(
      { error: "Error en cercar la fitxa de la pel·lícula." },
      { status: 500 }
    );
  }
}
