// References are user-confirmed relative paths, never claims of file access.
export function validReferencePath(value) {
  return typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= 240 && !value.startsWith('/') && !/[\\:\u0000-\u001f\u007f]/.test(value) && !value.split('/').some((x,i,a)=>x==='..'||x==='.'||(!x&&i!==a.length-1));
}
export function validateReferencePaths(values) {
  return Array.isArray(values) && values.length<=20 && new Set(values).size===values.length && values.every(validReferencePath);
}
