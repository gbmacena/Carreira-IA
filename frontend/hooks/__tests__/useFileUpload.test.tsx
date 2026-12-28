import { act, renderHook } from "@testing-library/react";
import { useFileUpload } from "../useFileUpload";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
const post = api.post as jest.Mock;

const pdf = () => {
  const file = new File(["%PDF-1.4"], "curriculo.pdf", {
    type: "application/pdf",
  });
  // O jsdom não tem Blob.text().
  file.slice = () => ({ text: async () => "%PDF-1.4" }) as Blob;
  return file;
};

async function send(answer: () => Promise<unknown>) {
  post.mockImplementationOnce(answer);
  const onSuccess = jest.fn();
  const { result } = renderHook(() => useFileUpload(onSuccess));
  await act(() => result.current.handleFileChange(pdf()));
  await act(() => result.current.submitUpload());
  return { result, onSuccess };
}

const refuse = (status: number, message: string) => () =>
  Promise.reject({ response: { status, data: { message } } });

describe("useFileUpload", () => {
  it.each([
    ["currículo novo", 201, false],
    ["currículo já enviado", 200, true],
  ])("avisa que terminou: %s", async (_, status, repeated) => {
    const { result, onSuccess } = await send(async () => ({ status }));

    expect(post.mock.calls.at(-1)[0]).toBe("/analyses");
    expect(onSuccess).toHaveBeenCalledWith(repeated);
    expect(result.current.formData.file).toBeNull();
  });

  it("mostra junto do arquivo o aviso de PDF escaneado", async () => {
    const { result, onSuccess } = await send(
      refuse(422, "Este PDF parece escaneado"),
    );

    expect(result.current.fileError).toBe("Este PDF parece escaneado");
    expect(result.current.error).toBe("");
    expect(result.current.loading).toBe(false);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("mostra os outros erros perto do botão", async () => {
    const { result } = await send(refuse(429, "Limite diário atingido"));

    expect(result.current.error).toBe("Limite diário atingido");
    expect(result.current.fileError).toBe("");
  });
});
