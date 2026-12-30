{{- define "gw.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 40 | trimSuffix "-" -}}
{{- end -}}

{{- define "gw.fullname" -}}
{{- if .Values.fullnameOverride -}}
{{- .Values.fullnameOverride | trunc 40 | trimSuffix "-" -}}
{{- else -}}
{{- $name := default .Chart.Name .Values.nameOverride -}}
{{- if contains $name .Release.Name -}}{{- .Release.Name | trunc 40 | trimSuffix "-" -}}{{- else -}}{{- printf "%s-%s" .Release.Name $name | trunc 40 | trimSuffix "-" -}}{{- end -}}
{{- end -}}
{{- end -}}

{{- define "gw.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
app.kubernetes.io/name: {{ include "gw.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: git-wrapped
{{- end -}}

{{/* Selector labels of a component: web, auth or sync. */}}
{{- define "gw.selector" -}}
app.kubernetes.io/name: {{ include "gw.name" .ctx }}
app.kubernetes.io/instance: {{ .ctx.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{- define "gw.claim" -}}
{{- if .Values.persistence.existingClaim -}}{{ .Values.persistence.existingClaim }}{{- else -}}{{ include "gw.fullname" . }}-site{{- end -}}
{{- end -}}

{{- define "gw.settingsStore" -}}
{{- $s := .Values.settings.store -}}
{{- if and $s (ne $s "local") (ne $s "database") -}}{{- fail "settings.store must be empty, “local” or “database”" -}}{{- end -}}
{{- if eq $s "database" -}}{{- $_ := required "settings.existingSecret (with the “database-url” key) is required with settings.store=database" .Values.settings.existingSecret -}}{{- end -}}
{{- $s -}}
{{- end -}}

{{- define "gw.settingsClaim" -}}
{{- .Values.settings.existingClaim | default (printf "%s-settings" (include "gw.fullname" .)) -}}
{{- end -}}

{{/* The variables of a database of settings, for the sign-in service and the synchronisation. */}}
{{- define "gw.settingsDatabaseEnv" -}}
- name: SETTINGS_DATABASE_URL
  valueFrom: { secretKeyRef: { name: {{ .Values.settings.existingSecret }}, key: database-url } }
- name: SETTINGS_DATABASE_PASSWORD
  valueFrom: { secretKeyRef: { name: {{ .Values.settings.existingSecret }}, key: database-password, optional: true } }
{{- with .Values.settings.plaintextHosts }}
- { name: SETTINGS_DATABASE_PLAINTEXT_HOSTS, value: {{ join "," . | quote }} }
{{- end }}
{{- end -}}

{{- define "gw.origins" -}}
{{- $o := .Values.auth.allowedOrigins -}}
{{- if $o -}}{{ join "," $o }}{{- else -}}{{ required "site.url is required (public address of the site)" .Values.site.url | trimSuffix "/" }}{{- end -}}
{{- end -}}

{{- define "gw.containerSecurity" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: [ALL]
{{- end -}}
