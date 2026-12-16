/**
 * El largo mínimo de una contraseña. Lo largo pesa más que los símbolos: una
 * frase de cuatro palabras es más difícil de adivinar que "P4ssw0rd!" y más
 * fácil de recordar.
 *
 * Va también en el panel de Supabase (Authentication → Policies → Password),
 * que es el que manda de verdad: esto sólo avisa antes de ir hasta allá.
 */
export const CONTRASENA_MINIMA = 10;
