import { Octokit } from "@octokit/rest";
import { expect, it } from "vitest";
import { ensureWorkflowFile } from "../src/workflow";

it("commits a complete Bonk workflow to a repository that has none", async () => {
  let committed = "";
  const fetchStub = async (url: string, init: { method: string; body?: string }) => {
    const route = `${init.method} ${new URL(url).pathname.replace("/repos/acme/widgets", "")}`;
    if (route === "PUT /contents/.github%2Fworkflows%2Fbonk.yml") {
      committed = atob(JSON.parse(init.body ?? "{}").content);
      return Response.json({}, { status: 201 });
    }
    if (route === "GET /pulls") return Response.json([]);
    if (route === "GET /git/ref/heads%2Fmain") return Response.json({ object: { sha: "abc" } });
    if (route === "POST /git/refs") return Response.json({}, { status: 201 });
    if (route === "POST /pulls") return Response.json({ number: 7 }, { status: 201 });
    if (route === "POST /issues/1/comments") return Response.json({ id: 1 }, { status: 201 });
    return Response.json({ message: `No stub: ${route}` }, { status: 404 });
  };
  const octokit = new Octokit({ request: { fetch: fetchStub } });

  const result = await ensureWorkflowFile(octokit, "acme", "widgets", 1, "main");

  expect(result.prNumber).toBe(7);
  expect(committed.replaceAll("${{", "")).not.toContain("{{");
  expect(committed).toContain("ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}");
  expect(committed).toContain('model: "anthropic/claude-opus-5-6"');
  expect(committed).toContain("oidc_base_url: https://bonk.lunaris.sh/auth");
  expect(committed).toContain('mentions: "/bonk,@ask-bonk"');
});
