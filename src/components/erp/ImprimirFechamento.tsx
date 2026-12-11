"use client";

/**
 * Imprimir / salvar em PDF o fechamento. O navegador já gera o PDF ("Salvar como PDF" na janela de
 * impressão); o CSS abaixo esconde o que é tela (menu, seletor de mês, botões) e mostra o título,
 * para a folha sair só com o relatório.
 */
export function ImprimirFechamento() {
  return (
    <>
      <button type="button" className="btn-erp primary" onClick={() => window.print()}>
        🖨 Imprimir / PDF
      </button>
      <style>{`
        .so-imprimir { display: none; }
        @media print {
          .so-imprimir { display: block; }
          .nao-imprimir, nav, aside, header .btn-erp, .page-header .actions, button { display: none !important; }
          .erp-card { box-shadow: none !important; border: 1px solid #ccc; break-inside: avoid; }
          body { background: #fff !important; }
        }
      `}</style>
    </>
  );
}
