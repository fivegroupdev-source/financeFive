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
Object.defineProperty(exports, "__esModule", { value: true });
var supabase_js_2_49_4_1 = require("https://esm.sh/@supabase/supabase-js@2.49.4");
var corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
Deno.serve(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var authHeader, supabaseUrl, serviceRoleKey, supabaseClient, _a, caller, authError, dependent_id, adminClient, dependent, depUserId, _b, transactionsRes, fixedIncomeRes, stocksRes, optionsRes, quizAnswersRes, quizCategoriesRes, categoriesRes, quizAnswers, totalPoints, err_1, message;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0:
                if (req.method === "OPTIONS") {
                    return [2 /*return*/, new Response("ok", { headers: corsHeaders })];
                }
                _c.label = 1;
            case 1:
                _c.trys.push([1, 6, , 7]);
                authHeader = req.headers.get("Authorization");
                if (!authHeader) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Não autorizado" }), {
                            status: 401,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                supabaseUrl = Deno.env.get("SUPABASE_URL");
                serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
                supabaseClient = (0, supabase_js_2_49_4_1.createClient)(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY"), {
                    global: { headers: { Authorization: authHeader } },
                });
                return [4 /*yield*/, supabaseClient.auth.getUser()];
            case 2:
                _a = _c.sent(), caller = _a.data.user, authError = _a.error;
                if (authError || !caller) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Não autorizado" }), {
                            status: 401,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                return [4 /*yield*/, req.json()];
            case 3:
                dependent_id = (_c.sent()).dependent_id;
                if (!dependent_id) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "dependent_id é obrigatório" }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                adminClient = (0, supabase_js_2_49_4_1.createClient)(supabaseUrl, serviceRoleKey);
                return [4 /*yield*/, adminClient
                        .from("dependents")
                        .select("*")
                        .eq("id", dependent_id)
                        .eq("responsible_user_id", caller.id)
                        .single()];
            case 4:
                dependent = (_c.sent()).data;
                if (!dependent) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Dependente não encontrado ou acesso negado." }), {
                            status: 403,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                depUserId = dependent.user_id;
                if (!depUserId) {
                    return [2 /*return*/, new Response(JSON.stringify({
                            transactions: [],
                            fixedIncome: [],
                            stocks: [],
                            options: [],
                            quizAnswers: [],
                            quizCategories: [],
                            totalPoints: 0,
                            categories: [],
                        }), {
                            status: 200,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                return [4 /*yield*/, Promise.all([
                        adminClient.from("transactions").select("*, categories(name, icon)").eq("user_id", depUserId).order("transaction_date", { ascending: false }).limit(100),
                        adminClient.from("fixed_income_investments").select("*").eq("user_id", depUserId).order("start_date", { ascending: false }),
                        adminClient.from("stock_investments").select("*, stock_exits(*)").eq("user_id", depUserId).order("start_date", { ascending: false }),
                        adminClient.from("options_investments").select("*").eq("user_id", depUserId).order("entry_date", { ascending: false }),
                        adminClient.from("quiz_user_answers").select("*, quiz_questions(category_id, quiz_categories(name))").eq("user_id", depUserId),
                        adminClient.from("quiz_categories").select("*"),
                        adminClient.from("categories").select("*"),
                    ])];
            case 5:
                _b = _c.sent(), transactionsRes = _b[0], fixedIncomeRes = _b[1], stocksRes = _b[2], optionsRes = _b[3], quizAnswersRes = _b[4], quizCategoriesRes = _b[5], categoriesRes = _b[6];
                quizAnswers = quizAnswersRes.data || [];
                totalPoints = quizAnswers.reduce(function (s, a) { return s + (a.points_earned || 0); }, 0);
                return [2 /*return*/, new Response(JSON.stringify({
                        transactions: transactionsRes.data || [],
                        fixedIncome: fixedIncomeRes.data || [],
                        stocks: stocksRes.data || [],
                        options: optionsRes.data || [],
                        quizAnswers: quizAnswers,
                        quizCategories: quizCategoriesRes.data || [],
                        totalPoints: totalPoints,
                        categories: categoriesRes.data || [],
                    }), {
                        status: 200,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 6:
                err_1 = _c.sent();
                message = err_1 instanceof Error ? err_1.message : "Erro inesperado";
                return [2 /*return*/, new Response(JSON.stringify({ error: message }), {
                        status: 500,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 7: return [2 /*return*/];
        }
    });
}); });
