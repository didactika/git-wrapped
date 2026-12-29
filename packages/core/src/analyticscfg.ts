import { z } from 'zod';
import { ENV_NAME, SAFE_ID, SAFE_ID_HELP, isSafeId } from './security';

/** Motores a los que se pueden exportar los datos. El primero es el recomendado. */
export const ANALYTICS_ENGINES = ['neo4j', 'mongodb', 'mysql', 'postgresql'] as const;
export type AnalyticsEngine = (typeof ANALYTICS_ENGINES)[number];

const env = z.string().regex(ENV_NAME, 'debe ser el nombre de una variable de entorno');

/** Exportación opcional a una base de datos (`git-wrapped export`). Aquí solo van nombres de variables, nunca credenciales. */
export const AnalyticsSchema = z.object({
  /** Motor por defecto; `--to` lo sustituye. */
  engine: z.enum(ANALYTICS_ENGINES).optional(),
  /** Nombre de esta instancia dentro de la base de datos: solo se cambian o borran los datos que llevan este nombre. */
  instance: z.string({ error: 'es obligatorio: un nombre propio de esta instancia, por ejemplo «mi-equipo»' }).regex(SAFE_ID, `no válido: ${SAFE_ID_HELP}`).refine(isSafeId, 'no puede contener «..»'),
  url_env: env.default('ANALYTICS_URL'),
  user_env: env.default('ANALYTICS_USER'),
  password_env: env.default('ANALYTICS_PASSWORD'),
  /** Guarda también el texto de los mensajes de commit. */
  commit_messages: z.boolean().default(false),
  /** Servidores (además del propio equipo) a los que se permite conectar sin cifrado o sin comprobar el certificado. */
  allow_plaintext_to_hosts: z.array(z.string().min(1).max(253)).default([]),
  /** Con `encrypt: true`, la base de datos guarda los datos legibles: hay que pedirlo aquí. */
  export_readable_data_of_encrypted_instance: z.boolean().default(false),
}).strict();

export type AnalyticsConfig = z.infer<typeof AnalyticsSchema>;
