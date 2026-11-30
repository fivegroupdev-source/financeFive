"use strict";
/// <reference path="../deno-shim.d.ts" />
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var supabase_js_2_1 = require("https://esm.sh/@supabase/supabase-js@2");
var corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
function fetchBCBSeries(serieId, startDate, endDate) {
    return __awaiter(this, void 0, void 0, function () {
        var url, res, data;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    url = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.".concat(serieId, "/dados?formato=json&dataInicial=").concat(startDate, "&dataFinal=").concat(endDate);
                    return [4 /*yield*/, fetch(url)];
                case 1:
                    res = _a.sent();
                    if (!res.ok)
                        return [2 /*return*/, []];
                    return [4 /*yield*/, res.json()];
                case 2:
                    data = _a.sent();
                    return [2 /*return*/, data.map(function (d) { return ({
                            date: d.data, // dd/MM/yyyy
                            value: parseFloat(d.valor),
                        }); })];
            }
        });
    });
}
function parseDate(ddmmyyyy) {
    var _a = ddmmyyyy.split("/"), d = _a[0], m = _a[1], y = _a[2];
    return { day: parseInt(d), month: parseInt(m), year: parseInt(y) };
}
function formatYearMonth(year, month) {
    return "".concat(year, "-").concat(String(month).padStart(2, "0"));
}
// Get last value of each month from a daily/monthly series
function aggregateMonthly(entries) {
    var map = new Map();
    for (var _i = 0, entries_1 = entries; _i < entries_1.length; _i++) {
        var e = entries_1[_i];
        var _a = parseDate(e.date), month = _a.month, year = _a.year;
        var ym = formatYearMonth(year, month);
        map.set(ym, e.value); // last value wins (data is chronological)
    }
    return map;
}
Deno.serve(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var supabaseUrl, serviceRoleKey, supabase, now, fiveYearsAgo, startDate, endDate, _a, selicData, cdiData, ipcaData, selicMap_1, cdiMap_1, ipcaMap_1, allYMs, _i, _b, ym, _c, _d, ym, _e, _f, ym, rows, inserted, _g, rows_1, row, error, error_1, message;
    return __generator(this, function (_h) {
        switch (_h.label) {
            case 0:
                if (req.method === "OPTIONS") {
                    return [2 /*return*/, new Response(null, { headers: corsHeaders })];
                }
                _h.label = 1;
            case 1:
                _h.trys.push([1, 7, , 8]);
                supabaseUrl = Deno.env.get("SUPABASE_URL");
                serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
                supabase = (0, supabase_js_2_1.createClient)(supabaseUrl, serviceRoleKey);
                now = new Date();
                fiveYearsAgo = new Date(now.getFullYear() - 5, now.getMonth(), 1);
                startDate = "01/".concat(String(fiveYearsAgo.getMonth() + 1).padStart(2, "0"), "/").concat(fiveYearsAgo.getFullYear());
                endDate = "".concat(String(now.getDate()).padStart(2, "0"), "/").concat(String(now.getMonth() + 1).padStart(2, "0"), "/").concat(now.getFullYear());
                return [4 /*yield*/, Promise.all([
                        fetchBCBSeries(432, startDate, endDate),
                        fetchBCBSeries(4391, startDate, endDate),
                        fetchBCBSeries(433, startDate, endDate),
                    ])];
            case 2:
                _a = _h.sent(), selicData = _a[0], cdiData = _a[1], ipcaData = _a[2];
                selicMap_1 = aggregateMonthly(selicData);
                cdiMap_1 = aggregateMonthly(cdiData);
                ipcaMap_1 = aggregateMonthly(ipcaData);
                allYMs = new Set();
                for (_i = 0, _b = selicMap_1.keys(); _i < _b.length; _i++) {
                    ym = _b[_i];
                    allYMs.add(ym);
                }
                for (_c = 0, _d = cdiMap_1.keys(); _c < _d.length; _c++) {
                    ym = _d[_c];
                    allYMs.add(ym);
                }
                for (_e = 0, _f = ipcaMap_1.keys(); _e < _f.length; _e++) {
                    ym = _f[_e];
                    allYMs.add(ym);
                }
                rows = Array.from(allYMs)
                    .sort()
                    .map(function (ym) {
                    var _a, _b, _c;
                    return ({
                        year_month: ym,
                        selic: (_a = selicMap_1.get(ym)) !== null && _a !== void 0 ? _a : null,
                        cdi: (_b = cdiMap_1.get(ym)) !== null && _b !== void 0 ? _b : null,
                        ipca: (_c = ipcaMap_1.get(ym)) !== null && _c !== void 0 ? _c : null,
                        updated_at: new Date().toISOString(),
                    });
                });
                inserted = 0;
                _g = 0, rows_1 = rows;
                _h.label = 3;
            case 3:
                if (!(_g < rows_1.length)) return [3 /*break*/, 6];
                row = rows_1[_g];
                return [4 /*yield*/, supabase
                        .from("monthly_rates")
                        .upsert(row, { onConflict: "year_month" })];
            case 4:
                error = (_h.sent()).error;
                if (!error)
                    inserted++;
                _h.label = 5;
            case 5:
                _g++;
                return [3 /*break*/, 3];
            case 6: return [2 /*return*/, new Response(JSON.stringify({ success: true, total: rows.length, upserted: inserted }), { headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }) })];
            case 7:
                error_1 = _h.sent();
                message = error_1 instanceof Error ? error_1.message : "Erro inesperado";
                return [2 /*return*/, new Response(JSON.stringify({ error: message }), { status: 500, headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }) })];
            case 8: return [2 /*return*/];
        }
    });
}); });
