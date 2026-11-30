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
var supabase_js_2_49_4_1 = require("https://esm.sh/@supabase/supabase-js@2.49.4");
var corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
Deno.serve(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var authHeader, supabaseUrl, serviceRoleKey, supabaseClient, _a, caller, authError, adminClient, _b, full_name, date_of_birth, email, password, birth, age, callerProfile, count, _c, newUser, createError, msg, depError, err_1, message;
    return __generator(this, function (_d) {
        switch (_d.label) {
            case 0:
                if (req.method === "OPTIONS") {
                    return [2 /*return*/, new Response("ok", { headers: corsHeaders })];
                }
                _d.label = 1;
            case 1:
                _d.trys.push([1, 11, , 12]);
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
                _a = _d.sent(), caller = _a.data.user, authError = _a.error;
                if (authError || !caller) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Não autorizado" }), {
                            status: 401,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                adminClient = (0, supabase_js_2_49_4_1.createClient)(supabaseUrl, serviceRoleKey);
                return [4 /*yield*/, req.json()];
            case 3:
                _b = _d.sent(), full_name = _b.full_name, date_of_birth = _b.date_of_birth, email = _b.email, password = _b.password;
                if (!full_name || !date_of_birth || !email || !password) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Todos os campos são obrigatórios." }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                if (password.length < 6) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "A senha deve ter no mínimo 6 caracteres." }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                birth = new Date(date_of_birth);
                age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
                if (age < 10 || age >= 18) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "O dependente deve ter entre 10 e 17 anos." }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                return [4 /*yield*/, adminClient
                        .from("profiles")
                        .select("plan")
                        .eq("user_id", caller.id)
                        .single()];
            case 4:
                callerProfile = (_d.sent()).data;
                if (!callerProfile || callerProfile.plan !== "familia") {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Apenas usuários do plano Família podem cadastrar dependentes." }), {
                            status: 403,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                return [4 /*yield*/, adminClient
                        .from("dependents")
                        .select("id", { count: "exact", head: true })
                        .eq("responsible_user_id", caller.id)];
            case 5:
                count = (_d.sent()).count;
                if ((count || 0) >= 3) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Limite de 3 dependentes atingido." }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                return [4 /*yield*/, adminClient.auth.admin.createUser({
                        email: email,
                        password: password,
                        email_confirm: true,
                        user_metadata: {
                            full_name: full_name,
                            date_of_birth: date_of_birth,
                            plan: "familia",
                        },
                    })];
            case 6:
                _c = _d.sent(), newUser = _c.data, createError = _c.error;
                if (createError) {
                    msg = createError.message.includes("already been registered")
                        ? "Este email já está cadastrado no sistema."
                        : createError.message;
                    return [2 /*return*/, new Response(JSON.stringify({ error: msg }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                // Assign 'minor' role
                return [4 /*yield*/, adminClient
                        .from("user_roles")
                        .update({ role: "minor" })
                        .eq("user_id", newUser.user.id)];
            case 7:
                // Assign 'minor' role
                _d.sent();
                return [4 /*yield*/, adminClient.from("dependents").insert({
                        responsible_user_id: caller.id,
                        user_id: newUser.user.id,
                        full_name: full_name,
                        date_of_birth: date_of_birth,
                        avatar_url: null,
                    })];
            case 8:
                depError = (_d.sent()).error;
                if (!depError) return [3 /*break*/, 10];
                return [4 /*yield*/, adminClient.auth.admin.deleteUser(newUser.user.id)];
            case 9:
                _d.sent();
                return [2 /*return*/, new Response(JSON.stringify({ error: "Erro ao criar dependente: " + depError.message }), {
                        status: 500,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 10: return [2 /*return*/, new Response(JSON.stringify({ success: true, message: "Dependente cadastrado com sucesso!" }), {
                    status: 200,
                    headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                })];
            case 11:
                err_1 = _d.sent();
                message = err_1 instanceof Error ? err_1.message : "Erro inesperado";
                return [2 /*return*/, new Response(JSON.stringify({ error: message }), {
                        status: 500,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 12: return [2 /*return*/];
        }
    });
}); });
