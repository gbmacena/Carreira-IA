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

const registerSchema = z.object({
  name: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerUser, user, loading: authLoading } = useAuth();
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
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    setError("");
    setLoading(true);

    try {
      await registerUser(data.name, data.email, data.password);
    } catch (err: any) {
      setError(requestErrorMessage(err, "Erro ao criar conta"));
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
      titulo="Criar conta"
      frase={{
        mantida: "Conhecimento",
        riscada: "avançado em pacote Office.",
        comentario: "Avançado em quê? Diga o que você faz com ele.",
      }}
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-5"
      >
        {error && <ErroCaneta>{error}</ErroCaneta>}
        <Campo
          id="name"
          rotulo="Nome completo"
          type="text"
          autoComplete="name"
          erro={errors.name?.message}
          {...register("name")}
        />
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
          autoComplete="new-password"
          ajuda="No mínimo 6 caracteres."
          erro={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>
      <p className="mt-6">
        Já tem conta?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-bold underline hover:no-underline"
        >
          Entrar
        </Link>
      </p>
    </FolhaDeAcesso>
  );
}
