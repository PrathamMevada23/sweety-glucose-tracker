import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, registrationSchema } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate } from 'react-router-dom';
import { Brand } from '@/components/brand';
import { ErrorState, LoadingScreen } from '@/components/feedback';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api, messageFor } from '@/lib/api';
import {
  queryClient,
  sessionKey,
  sessionQuery,
  updateSession,
} from '@/lib/queries';

type FormValues = { name?: string; email: string; password: string };

function AuthForm({ registration }: { registration: boolean }) {
  const [visible, setVisible] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver<FormValues, unknown, FormValues>(
      registration ? registrationSchema : loginSchema,
    ),
    defaultValues: registration
      ? { name: '', email: '', password: '' }
      : { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    clearErrors('root');
    try {
      const session = registration
        ? await api.register({
            name: values.name ?? '',
            email: values.email,
            password: values.password,
          })
        : await api.login({ email: values.email, password: values.password });
      await queryClient.cancelQueries({ queryKey: sessionKey });
      updateSession(session);
    } catch (error) {
      const fields =
        error instanceof ApiError ? error.detail.fields : undefined;
      const names = (['name', 'email', 'password'] as const).filter(
        (name) => fields?.[name] && (registration || name !== 'name'),
      );
      if (names.length) {
        for (const name of names) setError(name, { message: fields?.[name] });
      } else setError('root', { message: messageFor(error) });
    }
  });

  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <section className="w-full max-w-[440px]">
        <div className="mb-7 flex justify-center">
          <Brand />
        </div>
        <div className="panel p-6 sm:p-9">
          <h1 className="text-[30px] font-bold tracking-[-0.045em]">
            {registration ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-2 mb-7 text-sm leading-relaxed text-muted-foreground">
            {registration
              ? 'Start keeping track of your blood glucose readings.'
              : 'Log in to view your blood glucose readings.'}
          </p>
          <form className="space-y-4" onSubmit={submit} noValidate>
            {registration && (
              <Field id="name" label="Name" error={errors.name?.message}>
                <Input
                  id="name"
                  autoComplete="name"
                  required
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  {...register('name')}
                />
              </Field>
            )}
            <Field
              id="email"
              label="Email address"
              error={errors.email?.message}
            >
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
            </Field>
            <Field
              id="password"
              label="Password"
              error={errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="password"
                  className="pr-12"
                  type={visible ? 'text' : 'password'}
                  autoComplete={
                    registration ? 'new-password' : 'current-password'
                  }
                  required
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password
                      ? 'password-error'
                      : registration
                        ? 'password-hint'
                        : undefined
                  }
                  {...register('password')}
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="absolute top-1 right-1"
                  onClick={() => setVisible((value) => !value)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              {registration && !errors.password && (
                <p id="password-hint" className="text-sm text-muted-foreground">
                  Use at least 8 characters.
                </p>
              )}
            </Field>
            {errors.root?.message && (
              <ErrorState message={errors.root.message} />
            )}
            <Button
              className="mt-2 w-full"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting && (
                <LoaderCircle className="motion-safe:animate-spin" />
              )}
              {isSubmitting
                ? registration
                  ? 'Creating account…'
                  : 'Logging in…'
                : registration
                  ? 'Create account'
                  : 'Log in'}
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {registration ? 'Already have an account?' : 'New to Sweety?'}{' '}
          <Link
            className="font-bold text-primary underline-offset-4 hover:underline"
            to={registration ? '/login' : '/register'}
          >
            {registration ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  );
}

export default function AuthPage({
  registration = false,
}: {
  registration?: boolean;
}) {
  const session = useQuery(sessionQuery);
  if (session.isPending) return <LoadingScreen />;
  if (session.data) return <Navigate to="/" replace />;
  if (session.isError)
    return (
      <main className="mx-auto max-w-md p-5 pt-20">
        <ErrorState
          message={messageFor(session.error)}
          onRetry={() => void session.refetch()}
        />
      </main>
    );
  return <AuthForm key={String(registration)} registration={registration} />;
}
