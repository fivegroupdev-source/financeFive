"use strict";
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
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
var server_ts_1 = require("https://deno.land/std@0.168.0/http/server.ts");
var corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
(0, server_ts_1.serve)(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var results_1, bcbSeries, bcbPromises, dolarPromise, goldPromise, btcPromise, iboPromise, error_1;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                if (req.method === "OPTIONS") {
                    return [2 /*return*/, new Response(null, { headers: corsHeaders })];
                }
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                results_1 = {
                    selic: null, cdi: null, ipca: null, poupanca: null,
                    dolar: null, ouro: null, bitcoin: null, ibovespa: null,
                };
                bcbSeries = [
                    { key: "selic", code: "4390" },
                    { key: "cdi", code: "4391" },
                    { key: "ipca", code: "433" },
                    { key: "poupanca", code: "196" },
                ];
                bcbPromises = bcbSeries.map(function (_a) { return __awaiter(void 0, [_a], void 0, function (_b) {
                    var res, data, _c;
                    var _d;
                    var key = _b.key, code = _b.code;
                    return __generator(this, function (_e) {
                        switch (_e.label) {
                            case 0:
                                _e.trys.push([0, 4, , 5]);
                                return [4 /*yield*/, fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.".concat(code, "/dados/ultimos/1?formato=json"))];
                            case 1:
                                res = _e.sent();
                                if (!res.ok) return [3 /*break*/, 3];
                                return [4 /*yield*/, res.json()];
                            case 2:
                                data = _e.sent();
                                results_1[key] = ((_d = data === null || data === void 0 ? void 0 : data[0]) === null || _d === void 0 ? void 0 : _d.valor) ? parseFloat(data[0].valor.replace(",", ".")) : null;
                                _e.label = 3;
                            case 3: return [3 /*break*/, 5];
                            case 4:
                                _c = _e.sent();
                                return [3 /*break*/, 5];
                            case 5: return [2 /*return*/];
                        }
                    });
                }); });
                dolarPromise = (function () { return __awaiter(void 0, void 0, void 0, function () {
                    var res, data, _a;
                    var _b;
                    return __generator(this, function (_c) {
                        switch (_c.label) {
                            case 0:
                                _c.trys.push([0, 4, , 5]);
                                return [4 /*yield*/, fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json")];
                            case 1:
                                res = _c.sent();
                                if (!res.ok) return [3 /*break*/, 3];
                                return [4 /*yield*/, res.json()];
                            case 2:
                                data = _c.sent();
                                results_1.dolar = ((_b = data === null || data === void 0 ? void 0 : data[0]) === null || _b === void 0 ? void 0 : _b.valor) ? parseFloat(data[0].valor.replace(",", ".")) : null;
                                _c.label = 3;
                            case 3: return [3 /*break*/, 5];
                            case 4:
                                _a = _c.sent();
                                return [3 /*break*/, 5];
                            case 5: return [2 /*return*/];
                        }
                    });
                }); })();
                goldPromise = (function () { return __awaiter(void 0, void 0, void 0, function () {
                    var res, data, _a, res2, data2, goldBrl, _b;
                    var _c, _d, _e;
                    return __generator(this, function (_f) {
                        switch (_f.label) {
                            case 0:
                                _f.trys.push([0, 4, , 5]);
                                return [4 /*yield*/, fetch("https://api.coingecko.com/api/v3/simple/price?ids=pax-gold&vs_currencies=usd", {
                                        headers: { "Accept": "application/json" }
                                    })];
                            case 1:
                                res = _f.sent();
                                if (!res.ok) return [3 /*break*/, 3];
                                return [4 /*yield*/, res.json()];
                            case 2:
                                data = _f.sent();
                                results_1.ouro = (_d = (_c = data === null || data === void 0 ? void 0 : data["pax-gold"]) === null || _c === void 0 ? void 0 : _c.usd) !== null && _d !== void 0 ? _d : null;
                                _f.label = 3;
                            case 3: return [3 /*break*/, 5];
                            case 4:
                                _a = _f.sent();
                                return [3 /*break*/, 5];
                            case 5:
                                if (!(results_1.ouro == null)) return [3 /*break*/, 11];
                                _f.label = 6;
                            case 6:
                                _f.trys.push([6, 10, , 11]);
                                return [4 /*yield*/, fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.4/dados/ultimos/1?formato=json")];
                            case 7:
                                res2 = _f.sent();
                                if (!res2.ok) return [3 /*break*/, 9];
                                return [4 /*yield*/, res2.json()];
                            case 8:
                                data2 = _f.sent();
                                goldBrl = ((_e = data2 === null || data2 === void 0 ? void 0 : data2[0]) === null || _e === void 0 ? void 0 : _e.valor) ? parseFloat(data2[0].valor.replace(",", ".")) : null;
                                if (goldBrl && results_1.dolar) {
                                    // Convert BRL/gram to USD/troy oz (1 troy oz = 31.1035g)
                                    results_1.ouro = Math.round((goldBrl * 31.1035) / results_1.dolar * 100) / 100;
                                }
                                _f.label = 9;
                            case 9: return [3 /*break*/, 11];
                            case 10:
                                _b = _f.sent();
                                return [3 /*break*/, 11];
                            case 11: return [2 /*return*/];
                        }
                    });
                }); })();
                btcPromise = (function () { return __awaiter(void 0, void 0, void 0, function () {
                    var res, data, _a, res2, data2, _b;
                    var _c, _d, _e, _f;
                    return __generator(this, function (_g) {
                        switch (_g.label) {
                            case 0:
                                _g.trys.push([0, 4, , 5]);
                                return [4 /*yield*/, fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd", {
                                        headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0" }
                                    })];
                            case 1:
                                res = _g.sent();
                                if (!res.ok) return [3 /*break*/, 3];
                                return [4 /*yield*/, res.json()];
                            case 2:
                                data = _g.sent();
                                results_1.bitcoin = (_d = (_c = data === null || data === void 0 ? void 0 : data.bitcoin) === null || _c === void 0 ? void 0 : _c.usd) !== null && _d !== void 0 ? _d : null;
                                _g.label = 3;
                            case 3: return [3 /*break*/, 5];
                            case 4:
                                _a = _g.sent();
                                return [3 /*break*/, 5];
                            case 5:
                                if (!(results_1.bitcoin == null)) return [3 /*break*/, 11];
                                _g.label = 6;
                            case 6:
                                _g.trys.push([6, 10, , 11]);
                                return [4 /*yield*/, fetch("https://blockchain.info/ticker")];
                            case 7:
                                res2 = _g.sent();
                                if (!res2.ok) return [3 /*break*/, 9];
                                return [4 /*yield*/, res2.json()];
                            case 8:
                                data2 = _g.sent();
                                results_1.bitcoin = (_f = (_e = data2 === null || data2 === void 0 ? void 0 : data2.USD) === null || _e === void 0 ? void 0 : _e.last) !== null && _f !== void 0 ? _f : null;
                                _g.label = 9;
                            case 9: return [3 /*break*/, 11];
                            case 10:
                                _b = _g.sent();
                                return [3 /*break*/, 11];
                            case 11: return [2 /*return*/];
                        }
                    });
                }); })();
                iboPromise = (function () { return __awaiter(void 0, void 0, void 0, function () {
                    var res, data, _a;
                    var _b, _c, _d, _e, _f;
                    return __generator(this, function (_g) {
                        switch (_g.label) {
                            case 0:
                                _g.trys.push([0, 4, , 5]);
                                return [4 /*yield*/, fetch("https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=1d&range=1d", { headers: { "User-Agent": "Mozilla/5.0" } })];
                            case 1:
                                res = _g.sent();
                                if (!res.ok) return [3 /*break*/, 3];
                                return [4 /*yield*/, res.json()];
                            case 2:
                                data = _g.sent();
                                results_1.ibovespa = (_f = (_e = (_d = (_c = (_b = data === null || data === void 0 ? void 0 : data.chart) === null || _b === void 0 ? void 0 : _b.result) === null || _c === void 0 ? void 0 : _c[0]) === null || _d === void 0 ? void 0 : _d.meta) === null || _e === void 0 ? void 0 : _e.regularMarketPrice) !== null && _f !== void 0 ? _f : null;
                                _g.label = 3;
                            case 3: return [3 /*break*/, 5];
                            case 4:
                                _a = _g.sent();
                                return [3 /*break*/, 5];
                            case 5: return [2 /*return*/];
                        }
                    });
                }); })();
                return [4 /*yield*/, Promise.allSettled(__spreadArray(__spreadArray([], bcbPromises, true), [dolarPromise, goldPromise, btcPromise, iboPromise], false))];
            case 2:
                _a.sent();
                return [2 /*return*/, new Response(JSON.stringify(results_1), {
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 3:
                error_1 = _a.sent();
                console.error("Market data error:", error_1);
                return [2 /*return*/, new Response(JSON.stringify({ error: "Failed to fetch market data" }), {
                        status: 500,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 4: return [2 /*return*/];
        }
    });
}); });
