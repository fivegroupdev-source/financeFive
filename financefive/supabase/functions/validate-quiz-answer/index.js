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
Deno.serve(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var supabase, _a, question_id, selected_answer, source, _b, data_1, error_1, isCorrect_1, _c, data, error, correctLetters, selectedLetters_1, isCorrect, err_1, message;
    return __generator(this, function (_d) {
        switch (_d.label) {
            case 0:
                if (req.method === "OPTIONS") {
                    return [2 /*return*/, new Response("ok", { headers: corsHeaders })];
                }
                _d.label = 1;
            case 1:
                _d.trys.push([1, 6, , 7]);
                supabase = (0, supabase_js_2_1.createClient)(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
                return [4 /*yield*/, req.json()];
            case 2:
                _a = _d.sent(), question_id = _a.question_id, selected_answer = _a.selected_answer, source = _a.source;
                if (!question_id || !selected_answer) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Missing question_id or selected_answer" }), {
                            status: 400,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                if (!(source === "quiz_palavra")) return [3 /*break*/, 4];
                return [4 /*yield*/, supabase
                        .from("quiz_palavra")
                        .select("resposta_correta")
                        .eq("id", question_id)
                        .single()];
            case 3:
                _b = _d.sent(), data_1 = _b.data, error_1 = _b.error;
                if (error_1 || !data_1) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Question not found" }), {
                            status: 404,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                isCorrect_1 = data_1.resposta_correta.trim().toUpperCase() === String(selected_answer).trim().toUpperCase();
                return [2 /*return*/, new Response(JSON.stringify({ is_correct: isCorrect_1, correct_answer: data_1.resposta_correta }), { headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }) })];
            case 4: return [4 /*yield*/, supabase
                    .from("quiz_questions")
                    .select("correct_answers, answer_type")
                    .eq("id", question_id)
                    .single()];
            case 5:
                _c = _d.sent(), data = _c.data, error = _c.error;
                if (error || !data) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: "Question not found" }), {
                            status: 404,
                            headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                        })];
                }
                correctLetters = data.correct_answers.toUpperCase().split(",").map(function (s) { return s.trim(); });
                selectedLetters_1 = selected_answer.toUpperCase().split(",").map(function (s) { return s.trim(); });
                isCorrect = false;
                if (data.answer_type === "multiple") {
                    isCorrect =
                        correctLetters.length === selectedLetters_1.length &&
                            correctLetters.every(function (l) { return selectedLetters_1.includes(l); });
                }
                else {
                    isCorrect = correctLetters.includes(selectedLetters_1[0]);
                }
                return [2 /*return*/, new Response(JSON.stringify({ is_correct: isCorrect, correct_answer: data.correct_answers }), {
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 6:
                err_1 = _d.sent();
                message = err_1 instanceof Error ? err_1.message : "Erro inesperado";
                return [2 /*return*/, new Response(JSON.stringify({ error: message }), {
                        status: 500,
                        headers: __assign(__assign({}, corsHeaders), { "Content-Type": "application/json" }),
                    })];
            case 7: return [2 /*return*/];
        }
    });
}); });
