# Reporte de Paletizado + Prueba Eléctrica — Análisis y especificación de backend

**Origen:** "Requerimiento de Mejoras - Paletizado Thermofisher y Reporte Dacsys" (21-oct-2026)
**Fecha de análisis:** 2026-10-23 · **Actualizado:** 2026-10-27 (fuente de la prueba eléctrica: **PLIS**)
**Front:** PaletizadoThermo (React + Vite)
**APIs:**
- **8001** — FastAPI (`em10vs0010.embraco.com:8001`). Conectada a PLIS (`MSSQL_CONFIG`), DAQSYS y ECMFAN.
- **8002** — Django REST (`10.13.225.20:8002`). Dueña de `Pallet` y `MountedComponent`. Sin conexión a bases de pruebas.

---

## 1. Veredicto

**Se necesitan cambios en las dos APIs.**

| API | ¿Por qué? |
|---|---|
| **8001** | Los datos de la prueba eléctrica viven en PLIS (`RESULTS_HEADER`) y el query ya existe en `GET /api/v1/test-result`, pero: (a) acepta **un** barcode por llamada y (b) pasa el resultado por `consolidate_result()`, que lo transforma al formato del Stepper del front y pierde los campos crudos. |
| **8002** | No hay endpoint que filtre componentes por **fecha** ni por **serial**. `GET /logs/` solo filtra por `workstation` y `sap_success`. `MountedComponent` **no guarda fecha/hora de montaje** (hay que agregarla). |

Aunque el requerimiento dice "Dacsys", los campos que pide (Result ID, Fecha Inicio, Fecha Fin, Barcode, Unit ID, Device ID, Status) corresponden a la tabla `RESULTS_HEADER` de **PLIS**. La tabla `DAQSYS_results_MAIN` solo tiene confirmadas `nserie`, `status` y `date_time`.

---

## 2. Fuente de datos: PLIS

### 2.1 Tablas (vía conexión `MSSQL_CONFIG` de 8001)

| Tabla | Uso |
|---|---|
| `[PLIS].[dbo].[RESULTS_HEADER]` | Resultado de cada prueba. |
| `[PLIS].[dbo].[FAILCODES]` | Descripción del código de falla (`DESCRIPTOR`). JOIN por `ID` + `DEVICE_ID`. |
| `[PLIS].[dbo].[LIMITS_HEADER]` | Descripción de límites (opcional para el reporte). |

### 2.2 Mapeo de campos

| Campo del reporte | Columna PLIS |
|---|---|
| Result ID | `RESULTS_HEADER.SEQNO` |
| Fecha Inicio | `RESULTS_HEADER.DATE_START_TEST` |
| Fecha Fin | `RESULTS_HEADER.DATE_TESTED` |
| Barcode | `RESULTS_HEADER.BARCODE` |
| Unit ID | `RESULTS_HEADER.UNIT_ID` |
| Device ID | `RESULTS_HEADER.DEVICE_ID` |
| Status | `RESULTS_HEADER.STATUS` (1 = PASS, 0 = FAIL) |
| *(opcional)* Motivo de falla | `FAILCODES.DESCRIPTOR` |

### 2.3 Regla actual del query (`GET /test-result`)

Devuelve **una fila por `DEVICE_ID`**, no una por serial:

- `ROW_NUMBER() OVER (PARTITION BY rh.[DEVICE_ID] ORDER BY rh.[DATE_TESTED] DESC)` → la más reciente por equipo.
- Si en ese equipo existe alguna prueba con `STATUS = 1`, se descartan las fallidas (prefiere la aprobada).

Si una unidad pasa por varias estaciones registradas en PLIS, hay varias filas.

**Decisión (2026-11-02):** la estación de prueba eléctrica es **`UNIT_ID = 97`**. El reporte filtra solo esa estación y entrega **una fila por unidad**: se particiona por `BARCODE` (no por `DEVICE_ID`), así que si la unidad se probó en más de un equipo de la estación 97, se toma la prueba aprobada más reciente y, si ninguna aprobó, la más reciente.

### 2.4 Llave de cruce

`MountedComponent.condenser_unit_serial` (8002) se guarda **crudo**, con el espacio interno (ej. `26011208145580578A 0100490`), y es **el mismo string** que el front envía como `barcode` a `GET /test-result` al montar (`PaletizationView.jsx:570` y `:616`). Cruce por igualdad con `UPPER(LTRIM(RTRIM()))` en ambos lados.

**No** usar `normalize_condenser_serial` (últimos 18 sin espacios): ese formato es solo para SAP.

---

## 3. Especificación — API 8001

### 3.1 Nuevo endpoint en lote

```
POST /api/v1/test-result/bulk
Content-Type: application/json

{
  "barcodes": ["26011208145580578A 0100490", "26011208145580579A 0100491"],
  "unit_ids": [97]             // opcional; default [97] = prueba eléctrica (§2.3)
}
```

- `unit_ids` permite reutilizar el endpoint para otras estaciones en el futuro; si no se envía, se usa `[97]`.

- Máximo 1,000 barcodes por request (si llegan más → `400`).
- Ejecutar en bloques de 500 (`IN (?, ?, ...)`; SQL Server admite ~2,100 parámetros).
- **No** pasar por `consolidate_result()`: devolver los campos crudos.
- Si PLIS no responde, dejar que `_execute` lance el `503` existente.

**Query (misma lógica que `/test-result`, filtrando la estación 97 y particionando por barcode):**

```sql
SELECT * FROM (
  SELECT
    rh.[SEQNO]           AS result_id,
    rh.[BARCODE]         AS barcode,
    rh.[DATE_START_TEST] AS start_time,
    rh.[DATE_TESTED]     AS end_time,
    rh.[UNIT_ID]         AS unit_id,
    rh.[DEVICE_ID]       AS device_id,
    rh.[AREA_ID]         AS area_id,
    rh.[STATUS]          AS status,
    fc.[DESCRIPTOR]      AS failcode_descriptor,
    ROW_NUMBER() OVER (
      PARTITION BY rh.[BARCODE]
      ORDER BY rh.[STATUS] DESC, rh.[DATE_TESTED] DESC
    ) AS rn
  FROM [PLIS].[dbo].[RESULTS_HEADER] rh
  LEFT JOIN [PLIS].[dbo].[FAILCODES] fc
         ON rh.[FAILCODE] = fc.[ID] AND rh.[DEVICE_ID] = fc.[DEVICE_ID]
  WHERE rh.[BARCODE] IN (...)
    AND rh.[UNIT_ID] IN (...)   -- default (97)
) t
WHERE t.rn = 1
ORDER BY t.barcode;
```

> Si `unit_ids` trae más de una estación, particionar por `BARCODE, UNIT_ID` para obtener una fila por estación.

> `ORDER BY STATUS DESC, DATE_TESTED DESC` reproduce la regla actual de "preferir la prueba aprobada; si no hay, la más reciente" en un solo paso. Se usa `LEFT JOIN` a `FAILCODES` para no perder pruebas cuyo `FAILCODE` no tenga descripción (el endpoint actual usa `JOIN` y las descarta).

**Respuesta (200):**

```json
{
  "results": [
    {
      "result_id": 845512,
      "barcode": "26011208145580578A 0100490",
      "start_time": "2026-10-21T07:58:02",
      "end_time": "2026-10-21T07:59:40",
      "unit_id": 97,
      "device_id": 3,
      "area_id": 1,
      "status": "PASS",
      "failcode_descriptor": "OK"
    }
  ],
  "not_found": ["26011208145580579A 0100491"]
}
```

- `status`: `1 → "PASS"`, `0 → "FAIL"`. Si existen otros valores (p. ej. abortada), documentar el mapeo.
- Índice recomendado en PLIS: `RESULTS_HEADER (BARCODE, UNIT_ID, DATE_TESTED DESC)` (verificar con el DBA si ya existe).

### 3.2 Bug aparte en `GET /test-result-daqsys` (no bloquea el reporte)

`all_visited` nunca cambia, así que `global_status` **siempre es 1**: una unidad con FAIL en DAQSYS se puede montar. Solo bloquea cuando no hay registro (truena `result[0]` con `None` y se devuelve `{"error": ...}` con 200). Fix:

```python
result = cursor.fetchone()
ok = result is not None and result[0] == 1
new_item = {..., 'status': 'visited' if ok else 'unvisited', ...}
return {'results': [new_item], 'global_status': 1 if ok else 0}
```

---

## 4. Especificación — API 8002

### 4.1 Modelo (confirmado en `PaletizationCDUBack/core/pallets/models.py`)

Estado actual:

- `MountedComponent` **no tiene ninguna fecha** (`pallet`, seriales, códigos de material, `material_type`, `send_to_sap`, `sap_status`). La única fecha es `Pallet.datetime_created`. `genealogy.Component` tampoco tiene fecha.
- `condenser_unit_serial` **no tiene índice ni `unique`** en BD; la unicidad solo la valida la vista al montar.
- BD: **SQLite** (`db.sqlite3`). `TIME_ZONE = 'UTC'`, `USE_TZ = True` → las fechas se guardan en UTC.
- `REST_FRAMEWORK` sin clases de autenticación/permisos → todo es `AllowAny`.

Cambios (migración `0009`):

```python
class MountedComponent(models.Model):
    ...
    condenser_unit_serial = models.CharField(max_length=250, db_index=True)
    datetime_mounted = models.DateTimeField(auto_now_add=True, null=True, db_index=True)
```

- `null=True` para no fallar con los registros existentes. `MountedComponentSerializer` usa `fields = '__all__'`, así que el campo se expone solo y el front actual no se rompe.
- **Histórico:** los componentes montados antes del despliegue quedan con `datetime_mounted = NULL`; en el reporte se usa `pallet.datetime_created`.
- Fecha de referencia (reporte y filtro por fechas): `Coalesce('datetime_mounted', 'pallet__datetime_created')`.
- **Zona horaria:** convertir a `America/Mexico_City` (`zoneinfo`) al formatear Fecha/Hora, y al interpretar `date_from`/`date_to`. No cambiar `TIME_ZONE` global.

### 4.2 Nuevo endpoint de reporte

```
GET /api/v1/paletization/thermo/report/
```

| Param | Tipo | Requerido | Notas |
|---|---|---|---|
| `workstation` | string | sí | `MXSG002`. |
| `date_from`, `date_to` | `YYYY-MM-DD` | condicional | Sobre `datetime_mounted`. Inclusivos. Máx. 31 días. |
| `pallet` | string | condicional | `pallet.identifier` exacto. |
| `serial` | string | condicional | `UPPER(TRIM())`, coincidencia exacta. |
| `format` | `json` \| `csv` \| `xlsx` | no (default `json`) | |

Debe venir al menos uno: rango de fechas, `pallet` o `serial`. Si no → `400 {"msg": "Debe indicar rango de fechas, palet o serial"}`.

**Flujo:**

1. `MountedComponent.objects.filter(pallet__workstation=..., ...).select_related('pallet')` — una query, tope 10,000 filas.
2. `requests.post` a `8001 /api/v1/test-result/bulk` con los seriales en bloques de 1,000 y `unit_ids: [97]`, `timeout=10`. `requests` ya está importado en `views.py`.
3. Unir en memoria por serial normalizado. Sin prueba → `test: null`, Status `NO TEST`.
4. Responder JSON o archivo.

**Respuesta `json` (200):**

```json
{
  "count": 2,
  "generated_at": "2026-10-27T14:05:11-06:00",
  "results": [
    {
      "pallet": "P0001234",
      "condenser_unit_serial": "26011208145580578A 0100490",
      "paletization_date": "2026-10-21",
      "paletization_time": "08:14:55",
      "test": {
        "result_id": 845512,
        "start_time": "2026-10-21T07:58:02",
        "end_time": "2026-10-21T07:59:40",
        "barcode": "26011208145580578A 0100490",
        "unit_id": 97,
        "device_id": 3,
        "status": "PASS"
      }
    },
    {
      "pallet": "P0001234",
      "condenser_unit_serial": "26011208145580579A 0100491",
      "paletization_date": "2026-10-21",
      "paletization_time": "08:15:31",
      "test": null
    }
  ]
}
```

**Respuesta `csv` / `xlsx`:** `Content-Disposition: attachment; filename="reporte_paletizado_prueba_electrica_YYYYMMDD_HHMM.<ext>"`. CSV en UTF-8 con BOM. Columnas:

| # | Encabezado | Origen |
|---|---|---|
| 1 | Palet | `pallet.identifier` |
| 2 | Serial Unidad Condensadora | `condenser_unit_serial` |
| 3 | Fecha | `datetime_mounted` (o `pallet.datetime_created`) → `AAAA-MM-DD` |
| 4 | Hora | `datetime_mounted` (o `pallet.datetime_created`) → `HH:MM:SS` |
| 5 | Result ID | PLIS `SEQNO` |
| 6 | Fecha Inicio | PLIS `DATE_START_TEST`, `AAAA-MM-DD HH:MM:SS` |
| 7 | Fecha Fin | PLIS `DATE_TESTED`, `AAAA-MM-DD HH:MM:SS` |
| 8 | Barcode | PLIS `BARCODE` |
| 9 | Unit ID | PLIS `UNIT_ID` |
| 10 | Device ID | PLIS `DEVICE_ID` |
| 11 | Status | `PASS` / `FAIL` / `NO TEST` |

> Si no se quiere generar archivos en Django, basta con `format=json`; el front arma CSV/XLSX.

**Errores:**

| Caso | Respuesta |
|---|---|
| Sin filtros / rango inválido o > 31 días | `400 {"msg": ...}` |
| Más de 10,000 filas | `400 {"msg": "Acote el rango de búsqueda"}` |
| Palet no existe | `404 {"msg": "Palet no encontrado"}` |
| Sin resultados | `200` con `count: 0` |
| 8001 / PLIS no responde | `502 {"msg": "No fue posible consultar PLIS"}` (nunca un reporte incompleto en silencio) |
| Rol no autorizado | `403` |

### 4.3 Seguridad

- Roles: Operador de Paletizado, Supervisor de Calidad, Administrador.
- **Decisión:** control en el front (ocultar el botón según `sessionStorage.rol`), igual que el resto de la app; 8002 hoy es `AllowAny` en todos sus endpoints. Validar token en backend queda como mejora futura de toda la API, no solo de este endpoint.

### 4.4 Rendimiento

1 query a la BD de paletización + 1 request a 8001 (1–2 queries a PLIS) por cada 1,000 seriales → < 2 s esperado para 1,000 filas. Cumple el requisito de 5 s.

---

## 5. Trabajo de frontend (después del backend)

1. Botón **"Descargar Reporte de Paletizado y Prueba Eléctrica"** en `PaletizationView`, visible solo para los roles permitidos.
2. Modal con filtros (rango de fechas, palet, serial) y formato (CSV/XLSX).
3. Llamada a `GET 8002 /thermo/report/` y descarga del archivo (o armado CSV/XLSX con SheetJS si se usa `format=json`).
4. Estados de carga, vacío y errores (`400/403/404/502`) con `notifyError`.

## 6. Resumen de cambios por equipo

| API | Cambio | Tamaño |
|---|---|---|
| 8001 | `POST /api/v1/test-result/bulk` (reutiliza el query de PLIS) | Chico |
| 8001 | Fix `global_status` en `/test-result-daqsys` (independiente) | Muy chico |
| 8002 | Campo `datetime_mounted` + índice en `condenser_unit_serial` (migración `0009`) | Chico |
| 8002 | `GET /api/v1/paletization/thermo/report/` | Mediano |
| Front | Botón, modal de filtros y descarga | Mediano |

## 7. Decisiones tomadas

1. Fuente de la prueba eléctrica: **PLIS `RESULTS_HEADER`, `UNIT_ID = 97`**, una fila por unidad.
2. `STATUS`: `1 → PASS`, cualquier otro valor `→ FAIL` (misma regla que el query actual). Sin prueba → `NO TEST`.
3. El endpoint en lote de 8001 no usa `consolidate_result`; devuelve campos crudos.
4. `MountedComponent` no tiene fecha → se agrega `datetime_mounted`; el histórico usa `pallet.datetime_created`.
5. Roles: control visual en el front por `sessionStorage.rol`.
