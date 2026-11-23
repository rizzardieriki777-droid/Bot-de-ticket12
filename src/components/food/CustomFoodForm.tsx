"use client";

import { useActionState } from "react";
import { createCustomFood, type FoodFormState } from "@/modules/foods/actions";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

export function CustomFoodForm() {
  const [state, action, pending] = useActionState<FoodFormState, FormData>(createCustomFood, {});
  const num = (name: string, label: string, required = false, hint?: string) => (
    <Field label={label} htmlFor={name} hint={hint}><Input id={name} name={name} inputMode="decimal" required={required} /></Field>
  );
  return (
    <form action={action} className="space-y-4">
      <Field label="Nome do produto" htmlFor="name"><Input id="name" name="name" required maxLength={300} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Marca" htmlFor="brand"><Input id="brand" name="brand" maxLength={120} /></Field>
        <Field label="Código de barras" htmlFor="barcode"><Input id="barcode" name="barcode" inputMode="numeric" /></Field>
        <Field label="Valores por 100…" htmlFor="per_unit"><Select id="per_unit" name="per_unit"><option value="g">gramas (sólidos)</option><option value="ml">ml (bebidas)</option></Select></Field>
      </div>
      <Notice>Copie da tabela nutricional da embalagem, coluna “por 100 g/ml”. Se a tabela só tem “por porção”, converta: valor ÷ porção × 100.</Notice>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {num("kcal_100g", "Calorias (kcal)", true)}{num("protein_100g", "Proteínas (g)", true)}{num("carbs_100g", "Carboidratos (g)", true)}{num("fat_100g", "Gorduras totais (g)", true)}
        {num("sugars_100g", "Açúcares (g)")}{num("saturated_fat_100g", "Saturadas (g)")}{num("fiber_100g", "Fibras (g)")}{num("sodium_mg_100g", "Sódio (mg)")}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {num("serving_size_g", "Tamanho da porção (g/ml)")}
        <Field label="Descrição da porção" htmlFor="serving_description"><Input id="serving_description" name="serving_description" placeholder="ex.: 2 fatias (50 g)" /></Field>
      </div>
      <Field label="Ingredientes" htmlFor="ingredients_text"><Textarea id="ingredients_text" name="ingredients_text" maxLength={2000} /></Field>
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar produto"}</Button>
      <p className="text-xs text-muted">Fica visível só para você e aparece como “informado por usuário”.</p>
    </form>
  );
}
