import { useState, type FormEvent } from 'react';
import { signIn } from '../lib/sync';
import caveMap from '../../trimcave.jpg';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Введите логин и пароль');
      return;
    }
    setLoading(true);
    const result = await signIn(email.trim(), password, remember);
    setLoading(false);
    if (result.error) setError(result.error);
  };

  return (
    <div className="login-screen">
      <div
        className="login-backdrop"
        style={{ backgroundImage: `url(${caveMap})` }}
        aria-hidden="true"
      />
      <div className="login-vignette" aria-hidden="true" />

      <form className="login-card stone-frame" onSubmit={submit}>
        <div className="login-ornament" aria-hidden="true">
          <span>ᚱ</span>
          <span className="ornament-line" />
          <span>ᛗ</span>
          <span className="ornament-line" />
          <span>ᚱ</span>
        </div>

        <h1>Мория</h1>
        <p className="login-subtitle">Ферма Трима Бурьянобородого</p>

        <label className="field">
          <span className="field-label">Логин</span>
          <input
            className="field-input field-input-wide"
            type="email"
            autoComplete="username"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Пароль</span>
          <input
            className="field-input field-input-wide"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>Запомнить это устройство</span>
        </label>

        {error ? <p className="login-error">{error}</p> : null}

        <button type="submit" className="btn btn-primary btn-wide" disabled={loading}>
          {loading ? 'Проверяем…' : 'Войти'}
        </button>

        <p className="login-note">
          Доступ по приглашению. Общий прогресс синхронизируется между устройствами.
        </p>
      </form>
    </div>
  );
}
