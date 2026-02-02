/**
 * Streaming proxy for TA Ask AI endpoint.
 *
 * NextResponse.rewrite() buffers responses, breaking streaming.
 * This route properly forwards the stream without buffering.
 */

const TA_SERVICE_URL = process.env.TA_SERVICE_URL || "http://localhost:3001";

export async function POST(request: Request) {
  // Forward essential headers
  const headers = new Headers();
  headers.set("Content-Type", request.headers.get("Content-Type") || "application/json");

  // Forward cookies for session auth
  const cookies = request.headers.get("Cookie");
  if (cookies) {
    headers.set("Cookie", cookies);
  }

  // Forward auth header for JWT auth
  const auth = request.headers.get("Authorization");
  if (auth) {
    headers.set("Authorization", auth);
  }

  try {
    const response = await fetch(`${TA_SERVICE_URL}/ta/api/ai/command`, {
      method: "POST",
      headers,
      body: request.body,
      // @ts-expect-error - duplex is required for streaming request bodies
      duplex: "half",
    });

    // Handle non-success responses
    if (!response.ok) {
      const text = await response.text();
      return new Response(text, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") || "application/json" },
      });
    }

    // Handle missing body
    if (!response.body) {
      return new Response(JSON.stringify({ error: "No response body" }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Stream the response without buffering
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") || "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no", // Disable nginx buffering
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("[TA Proxy] Error:", error);
    return new Response(JSON.stringify({ error: "Failed to connect to TA service" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
