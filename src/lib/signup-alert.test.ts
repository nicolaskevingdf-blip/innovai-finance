import { afterEach, describe, expect, it, vi } from "vitest";
import { sendSignupAlert } from "./signup-alert";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("sendSignupAlert", () => {
  it("não envia nada sem configuração", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    vi.stubEnv("RESEND_API_KEY", ""); vi.stubEnv("SIGNUP_ALERT_TO", "");
    await sendSignupAlert("Maria", "https://exemplo.com");
    expect(f).not.toHaveBeenCalled();
  });
  it("envia nome escapado e link do painel, sem quebrar se a API falhar", async () => {
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 500 })); vi.stubGlobal("fetch", f);
    vi.stubEnv("RESEND_API_KEY", "teste"); vi.stubEnv("SIGNUP_ALERT_TO", "a@x.com, b@x.com");
    await sendSignupAlert("Zé <b>", "https://exemplo.com/");
    const [url, init] = f.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(url).toBe("https://api.resend.com/emails");
    expect(body.to).toEqual(["a@x.com", "b@x.com"]);
    expect(body.html).toContain("Zé &lt;b&gt;");
    expect(body.html).toContain("https://exemplo.com/radar/uso");
  });
  it("não lança erro se a rede falhar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.stubEnv("RESEND_API_KEY", "teste"); vi.stubEnv("SIGNUP_ALERT_TO", "a@x.com");
    await expect(sendSignupAlert("Ana", "https://exemplo.com")).resolves.toBeUndefined();
  });
});
