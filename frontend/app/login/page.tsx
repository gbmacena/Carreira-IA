"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { requestErrorMessage } from "@/utils/errors";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Campo } from "@/components/papel/Campo";
import { ErroCaneta } from "@/components/papel/Caneta";
import { FolhaDeAcesso } from "@/components/papel/FolhaDeAcesso";

const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      router.push("/dashboard");
    }
  }, [user, authLoading, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setError("");
    setLoading(true);

    try {
      await login(data.email, data.password);
    } catch (err: any) {
      setError(requestErrorMessage(err, "Erro ao fazer login"));
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <LoadingSpinner />;
  }

  if (user) {
    return <LoadingSpinner />;
  }

  return (
    <FolhaDeAcesso
      titulo="Entrar"
      frase={{
        mantida: "Referências",
        riscada: "disponíveis mediante solicitação.",
        comentario: "Ocupa uma linha e não informa nada.",
      }}
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-5"
      >
        {error && <ErroCaneta>{error}</ErroCaneta>}
        <Campo
          id="email"
          rotulo="Email"
          type="email"
          autoComplete="email"
          erro={errors.email?.message}
          {...register("email")}
        />
        <Campo
          id="password"
          rotulo="Senha"
          type="password"
          autoComplete="current-password"
          erro={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </form>
      <p className="mt-6">
        Ainda não tem conta?{" "}
        <Link
          href="/register"
          className="inline-flex min-h-11 items-center font-bold underline hover:no-underline"
        >
          Criar conta
        </Link>
      </p>
    </FolhaDeAcesso>
  );
}
