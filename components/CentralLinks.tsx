"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { dataHoraBR } from "@/lib/format";
import type { LinkItem, VersaoLink } from "@/lib/repo-eventos";

const CATS = ["Sistemas", "PDV", "Portaria e catracas", "Apps de celular", "Documentos", "Outros"];
const tam = (n: number | null) => (!n ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(n / 1024)} KB`);

async function api(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível concluir.");
  return j;
}

function Baixar({ v, protegido, destaque }: { v: VersaoLink; protegido: boolean; destaque?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const rotulo = v.arquivo ? "Baixar" : "Abrir link";
  if (!protegido) {
    return <a className={`btn ${destaque ? "primario" : "pequeno"}`} href={`/api/downloads/${v.id}`} target={v.arquivo ? undefined : "_blank"}>{rotulo}</a>;
  }
  return aberto ? (
    <form className="senha-dl" method="post" action={`/api/downloads/${v.id}`} target={v.arquivo ? undefined : "_blank"} onSubmit={() => setTimeout(() => setAberto(false), 800)}>
      <input type="password" name="senha" placeholder="Senha de download" required autoFocus autoComplete="off" />
      <button className={`btn ${destaque ? "primario" : "pequeno"}`}>{rotulo}</button>
      <button type="button" className="x" onClick={() => setAberto(false)}>×</button>
    </form>
  ) : (
    <button className={`btn ${destaque ? "primario" : "pequeno"}`} onClick={() => setAberto(true)}>🔒 {rotulo}</button>
  );
}

function NovaVersao({ item, onFim }: { item: LinkItem; onFim: () => void }) {
  const [versao, setVersao] = useState("");
  const [notas, setNotas] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [link, setLink] = useState("");
  const [prog, setProg] = useState<number | null>(null);
  const [erro, setErro] = useState("");

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      let dados: Record<string, unknown> = { versao, notas };
      if (arquivo) {
        setProg(0);
        const pasta = item.protegido ? "protegido" : "arquivos";
        const b = await upload(`${pasta}/${item.id}/${arquivo.name}`, arquivo, {
          access: "public",
          handleUploadUrl: "/api/links/upload",
          multipart: arquivo.size > 20 * 1024 * 1024,
          onUploadProgress: (p) => setProg(Math.round(p.percentage)),
        });
        dados = { ...dados, blob_url: b.url, nome_arquivo: arquivo.name, tamanho: arquivo.size };
      } else if (link.trim()) {
        dados = { ...dados, url_externa: link.trim() };
      } else {
        throw new Error("Escolha um arquivo ou cole um link.");
      }
      await api(`/api/links/${item.id}/versoes`, "POST", dados);
      onFim();
    } catch (x: any) {
      setErro(x.message || "Falha no envio.");
      setProg(null);
    }
  }

  return (
    <form className="nova-versao" onSubmit={publicar}>
      {erro && <div className="aviso erro">{erro}</div>}
      <div className="grade g2">
        <label className="campo">Versão<input value={versao} onChange={(e) => setVersao(e.target.value)} placeholder="Ex.: 1.4.2 ou 06/12/2026" required /></label>
        <label className="campo">O que mudou<input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ex.: correção na leitura do QR" /></label>
        <label className="campo">Arquivo (até 500 MB)<input type="file" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} /></label>
        <label className="campo">ou link desta versão<input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" disabled={!!arquivo} /></label>
      </div>
      {prog !== null && <div className="barra-up"><i style={{ width: `${prog}%` }} /><span>{prog}%</span></div>}
      <div className="acoes" style={{ marginTop: 10 }}>
        <button className="btn primario" disabled={prog !== null}>{prog !== null ? "Enviando…" : "Publicar versão"}</button>
        <span className="ajuda">As versões anteriores continuam guardadas.</span>
      </div>
    </form>
  );
}

function Item({ item, admin }: { item: LinkItem; admin: boolean }) {
  const [verTodas, setVerTodas] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState({ titulo: item.titulo, categoria: item.categoria, url: item.url, descricao: item.descricao, protegido: item.protegido, senha: "" });
  const [erro, setErro] = useState("");
  const atual = item.versoes[0];
  const podeEditar = admin || !item.protegido;

  async function salvar() {
    setErro("");
    try {
      await api(`/api/links/${item.id}`, "PUT", f);
      window.location.reload();
    } catch (x: any) { setErro(x.message); }
  }
  async function excluir() {
    if (!confirm(`Excluir “${item.titulo}” e todas as versões guardadas?`)) return;
    try { await api(`/api/links/${item.id}`, "DELETE"); window.location.reload(); } catch (x: any) { setErro(x.message); }
  }

  return (
    <div className={`link-card ${item.protegido ? "protegido" : ""}`}>
      <div className="link-cab">
        <div>
          <strong>{item.protegido ? "🔒 " : ""}{item.titulo}</strong>
          {item.descricao && <div className="mudo">{item.descricao}</div>}
          {item.protegido && !item.tem_senha && <div className="neg" style={{ fontSize: 12 }}>Senha de download ainda não definida{admin ? " — clique em Editar" : ""}.</div>}
        </div>
        <div className="acoes" style={{ justifyContent: "flex-end" }}>
          {item.url && <a className="btn pequeno" href={item.url} target="_blank" rel="noreferrer">Abrir</a>}
          {item.url && <button className="btn pequeno" onClick={() => navigator.clipboard.writeText(item.url)}>Copiar link</button>}
          {podeEditar && <button className="btn pequeno" onClick={() => setEditando(!editando)}>Editar</button>}
        </div>
      </div>

      {editando && (
        <div className="nova-versao">
          {erro && <div className="aviso erro">{erro}</div>}
          <div className="grade g2">
            <label className="campo">Nome<input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
            <label className="campo">Categoria<input list="cats-links" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} /></label>
            <label className="campo">Link principal (opcional)<input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></label>
            <label className="campo">Descrição<input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
            {admin && (
              <>
                <label className="campo check"><input type="checkbox" checked={f.protegido} onChange={(e) => setF({ ...f, protegido: e.target.checked })} /> Download protegido por senha</label>
                {f.protegido && <label className="campo">{item.tem_senha ? "Nova senha (em branco = manter)" : "Senha de download"}<input type="password" autoComplete="new-password" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} /></label>}
              </>
            )}
          </div>
          <div className="acoes" style={{ marginTop: 10 }}>
            <button className="btn primario pequeno" onClick={salvar}>Salvar</button>
            {admin && <button className="btn pequeno perigo" onClick={excluir}>Excluir</button>}
          </div>
        </div>
      )}

      {atual ? (
        <div className="versao-atual">
          <div>
            <span className="selo aprovada">Atual</span> <strong>{atual.versao || "sem número"}</strong>
            <span className="mudo"> · {dataHoraBR(atual.criado_em)}{atual.autor ? ` · ${atual.autor}` : ""}{atual.tamanho ? ` · ${tam(atual.tamanho)}` : ""}</span>
            {atual.notas && <div className="mudo">{atual.notas}</div>}
          </div>
          <Baixar v={atual} protegido={item.protegido} destaque />
        </div>
      ) : (
        <p className="mudo" style={{ margin: "8px 0 0" }}>{item.url ? "Sem arquivos guardados — só o link." : "Nenhuma versão publicada ainda."}</p>
      )}

      {item.versoes.length > 1 && (
        <button className="link-btn" onClick={() => setVerTodas(!verTodas)}>{verTodas ? "Esconder" : "Ver"} versões anteriores ({item.versoes.length - 1})</button>
      )}
      {verTodas && (
        <div className="versoes-antigas">
          {item.versoes.slice(1).map((v) => (
            <div key={v.id}>
              <div>
                <strong>{v.versao || "sem número"}</strong> <span className="mudo">· {dataHoraBR(v.criado_em)}{v.tamanho ? ` · ${tam(v.tamanho)}` : ""}{v.downloads ? ` · ${v.downloads} downloads` : ""}</span>
                {v.notas && <div className="mudo">{v.notas}</div>}
              </div>
              <Baixar v={v} protegido={item.protegido} />
            </div>
          ))}
        </div>
      )}

      {podeEditar && (
        publicando ? <NovaVersao item={item} onFim={() => window.location.reload()} /> : (
          <button className="btn pequeno" style={{ marginTop: 10 }} onClick={() => setPublicando(true)}>+ Publicar nova versão</button>
        )
      )}
    </div>
  );
}

export default function CentralLinks({ itens, admin }: { itens: LinkItem[]; admin: boolean }) {
  const [novo, setNovo] = useState(false);
  const [busca, setBusca] = useState("");
  const [f, setF] = useState({ titulo: "", categoria: "Sistemas", url: "", descricao: "", protegido: false, senha: "" });
  const [erro, setErro] = useState("");
  const filtrados = itens.filter((i) => !busca || (i.titulo + " " + i.descricao + " " + i.categoria).toLowerCase().includes(busca.toLowerCase()));
  const cats = [...new Set([...CATS, ...itens.map((i) => i.categoria)])].filter((c) => filtrados.some((i) => i.categoria === c));

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try { await api("/api/links", "POST", f); window.location.reload(); } catch (x: any) { setErro(x.message); }
  }

  return (
    <>
      <div className="filtros">
        <input placeholder="Buscar programa, link ou arquivo" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button className="btn primario" onClick={() => setNovo(!novo)}>+ Novo link ou programa</button>
      </div>
      {novo && (
        <form className="cartao" onSubmit={criar}>
          {erro && <div className="aviso erro">{erro}</div>}
          <div className="grade g2">
            <label className="campo">Nome<input required value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: PDV Bilheteria (Windows)" /></label>
            <label className="campo">Categoria<input list="cats-links" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} /></label>
            <label className="campo">Link (opcional)<input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></label>
            <label className="campo">Descrição<input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
            {admin && (
              <>
                <label className="campo check"><input type="checkbox" checked={f.protegido} onChange={(e) => setF({ ...f, protegido: e.target.checked })} /> Download protegido por senha</label>
                {f.protegido && <label className="campo">Senha de download<input type="password" autoComplete="new-password" required minLength={4} value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} /></label>}
              </>
            )}
          </div>
          <p className="ajuda" style={{ marginTop: 8 }}>Depois de criar, use “Publicar nova versão” para subir o arquivo.</p>
          <div className="acoes" style={{ marginTop: 10 }}><button className="btn primario">Criar</button></div>
        </form>
      )}
      {cats.map((c) => (
        <section key={c} style={{ marginBottom: 18 }}>
          <h2 className="ano">{c}</h2>
          <div className="links-grade">
            {filtrados.filter((i) => i.categoria === c).map((i) => <Item key={i.id} item={i} admin={admin} />)}
          </div>
        </section>
      ))}
      <datalist id="cats-links">{CATS.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}
