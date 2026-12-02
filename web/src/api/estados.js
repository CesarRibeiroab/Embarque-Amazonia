export function variantePorErro(erro) {
  if (!erro) return 'erro_rede';
  const status = typeof erro.status === 'number' ? erro.status : Number(erro.status || 0);
  if (status === 0 || erro.name === 'TypeError') return 'erro_rede';
  if (status === 503) return 'indisponivel';
  if (status === 401) return 'nao_autenticado';
  if (status === 404) return 'nao_encontrado';
  return 'indisponivel';
}
