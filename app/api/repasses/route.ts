import { randomBytes } from "crypto";
import { usuarioApi } from "@/lib/auth";
import { q1, json } from "@/lib/db";
import { corpo, erro, naoAutorizado, ok } from "@/lib/http";
import { REGRAS_PADRAO, PRODUTOR_VAZIO } from "@/lib/repasses";
import { registrarRep } from "@/lib/repo-repasses";
import { sincronizarConta } from "@/lib/sincronizar-repasse";
import { docValido, formatarDoc } from "@/lib/contratos";

/** Abre a conta de repasse de um evento, já com produtor e orçamento puxados do orçamento ligado. */
export async function POST(req: Request) {
  const u = await usuarioApi(true);
  if (!u) return naoAutorizado();
  const b = await corpo(req);
  const eventoId = Number(b?.evento_id) || null;
  let titulo = String(b?.titulo ?? "").trim().slice(0, 160);
  let data: string | null = null;
  const produtor = { ...PRODUTOR_VAZIO };
  const regras = { ...REGRAS_PADRAO };
  if (eventoId) {
    const ja = await q1(`SELECT id FROM repasse_contas WHERE evento_id = $1`, [eventoId]);
    if (ja) return erro("Este evento já tem conta de repasse.");
    const ev = await q1<{ nome: string; data: string; proposta_id: number | null }>(`SELECT nome, data, proposta_id FROM eventos WHERE id = $1`, [eventoId]);
    if (!ev) return erro("Evento não encontrado.", 404);
    titulo = titulo || ev.nome;
    data = ev.data || null;
    if (ev.proposta_id) {
      const p = await q1<{ dados: unknown; total: number; aprovado_total: number | null }>(
        `SELECT dados, total::float AS total, aprovado_total::float AS aprovado_total FROM propostas WHERE id = $1`,
        [ev.proposta_id],
      );
      if (p) {
        const d = json<any>(p.dados);
        produtor.nome = d?.cliente?.nome ?? "";
        produtor.documento = docValido(d?.cliente?.documento ?? "") ? formatarDoc(d.cliente.documento) : d?.cliente?.documento ?? "";
        produtor.whatsapp = d?.cliente?.telefone ?? "";
        produtor.email = d?.cliente?.email ?? "";
        produtor.responsavel = d?.cliente?.contato ?? "";
        regras.valorOrcamento = p.aprovado_total ?? p.total ?? 0;
      }
    }
  }
  if (!titulo) return erro("Informe o nome do evento.");
  const r = await q1<{ id: number }>(
    `INSERT INTO repasse_contas (evento_id, titulo, data_evento, produtor, regras, token, criado_por) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7) RETURNING id`,
    [eventoId, titulo, data, JSON.stringify(produtor), JSON.stringify(regras), randomBytes(24).toString("base64url"), u.id],
  );
  await registrarRep(r!.id, "Conta de repasse aberta", titulo, { uid: u.id });
  if (eventoId) await sincronizarConta(r!.id, eventoId, u.id);
  return ok({ id: r!.id });
}
