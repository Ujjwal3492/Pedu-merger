/**
 * Cloudflare Worker Backend for PDF Index Generation.
 * Accepts a populated Excel file (.xlsx) and converts it to PDF using ConvertAPI.
 */

export interface Env {
  CONVERT_API_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // 1. Handle CORS Preflight OPTIONS Request
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // 2. Handle POST /api/convert
    if (request.method === "POST" && url.pathname === "/api/convert") {
      const convertApiToken = env.CONVERT_API_SECRET;
      
      if (!convertApiToken) {
        return new Response(
          JSON.stringify({ 
            error: "CONVERT_API_SECRET is not configured on the Cloudflare Worker." 
          }), 
          { 
            status: 400, 
            headers: { 
              "Content-Type": "application/json", 
              "Access-Control-Allow-Origin": "*" 
            } 
          }
        );
      }

      try {
        const formData = await request.formData();
        const file = formData.get("file");

        if (!file || typeof file === "string") {
          return new Response(
            JSON.stringify({ error: "No file was uploaded in the 'file' parameter." }), 
            { 
              status: 400, 
              headers: { 
                "Content-Type": "application/json", 
                "Access-Control-Allow-Origin": "*" 
              } 
            }
          );
        }

        // Call ConvertAPI
        const convertApiUrl = "https://v2.convertapi.com/convert/xlsx/to/pdf";
        const convertApiFormData = new FormData();
        convertApiFormData.append("File", file);
        convertApiFormData.append("StoreFile", "false");

        const response = await fetch(convertApiUrl, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${convertApiToken}`,
          },
          body: convertApiFormData,
        });

        if (!response.ok) {
          const errorMsg = await response.text();
          console.error("ConvertAPI response error:", errorMsg);
          return new Response(
            JSON.stringify({ error: `ConvertAPI Error: ${response.statusText}`, details: errorMsg }), 
            { 
              status: response.status, 
              headers: { 
                "Content-Type": "application/json", 
                "Access-Control-Allow-Origin": "*" 
              } 
            }
          );
        }

        // ConvertAPI returns JSON with base64-encoded file data:
        // { "Files": [{ "FileName": "...", "FileData": "<base64>" }] }
        const result = await response.json() as { Files?: { FileData?: string }[] };
        const fileData = result?.Files?.[0]?.FileData;

        if (!fileData) {
          return new Response(
            JSON.stringify({ error: "ConvertAPI returned no file data", details: JSON.stringify(result) }),
            {
              status: 502,
              headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
              }
            }
          );
        }

        // Decode base64 to binary
        const binaryString = atob(fileData);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        return new Response(bytes.buffer, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="converted.pdf"',
            "Access-Control-Allow-Origin": "*",
          },
        });

      } catch (err: any) {
        console.error("Worker internal error:", err);
        return new Response(
          JSON.stringify({ error: "Internal worker error processing conversion", details: err?.message || err }), 
          { 
            status: 500, 
            headers: { 
              "Content-Type": "application/json", 
              "Access-Control-Allow-Origin": "*" 
            } 
          }
        );
      }
    }

    // Default route
    return new Response(
      "Cloudflare Worker Backend is running. Endpoint: POST /api/convert", 
      { 
        status: 200, 
        headers: { 
          "Content-Type": "text/plain",
          "Access-Control-Allow-Origin": "*",
        } 
      }
    );
  },
};
