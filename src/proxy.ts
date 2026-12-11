import { NextResponse, type NextRequest } from "next/server";

/**
 * Password-protects the dashboard with HTTP Basic auth (any username, DASHBOARD_PASSWORD as the
 * password). Webhooks and scheduled jobs have their own checks and are left out.
 */
export function proxy(request: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Set DASHBOARD_PASSWORD to open the dashboard.", { status: 503 });
    }
    return NextResponse.next();
  }
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (given === password) return NextResponse.next();
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="NodeZED HQ"' },
  });
}

export const config = {
  matcher: ["/((?!api/webhooks|api/jobs|_next/static|_next/image|favicon.ico).*)"],
};
