# Controle de Tempo Amor Fraterno

Sistema web local para gerenciar e dividir automaticamente o tempo de uso do computador.

## Como usar

Abra o arquivo `index.html` no Chrome, Chromium ou Edge.

Para testar instalação PWA e cache offline por Service Worker, use um servidor estático simples na pasta do projeto, por exemplo pelo Laragon ou outro servidor local. Não existe backend, API ou banco externo.

## Dados

Os dados ficam somente no navegador:

- IndexedDB como armazenamento principal
- localStorage como fallback

Senha da administração:

```text
Amor123456
```

## Arquivos

- `index.html`: estrutura da interface
- `style.css`: visual responsivo
- `app.js`: regras de tempo, tela, alertas e administração
- `storage.js`: persistência local
- `manifest.json`: configuração PWA
- `service-worker.js`: cache local básico
