import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { createSupplier, SupplierValidationError } from "@/domains/purchasing/application/supplier-use-cases";

// Cadastra um fornecedor ativo. Obrigatorios: razaoSocial e documento (CPF/CNPJ valido, unico).
// Opcionais: nomeFantasia, inscricaoEstadual, email, telefone, endereco (cep, logradouro, numero, bairro,
// cidade, uf...), condicaoPagamento, observacoes. Retorna { id }. Registra auditoria.
export async function POST(request: Request) {
  try {
    await requireModulo("fornecedores");
    const scope = await getDevelopmentTenantScope();
    const body = await request.json();
    const fornecedor = await createSupplier(scope, body);
    return NextResponse.json({ id: fornecedor.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao cadastrar fornecedor.";
    const status = authErrorStatus(error, error instanceof SupplierValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
