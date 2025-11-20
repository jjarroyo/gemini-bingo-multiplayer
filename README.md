<div align="center">

# 🎱 Gemini Bingo Multiplayer

**Una experiencia de Bingo en tiempo real, moderna y multijugador.**

[![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-Fast-purple?logo=vite)](https://vitejs.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime-orange?logo=firebase)](https://firebase.google.com/)
[![Tailwind](https://img.shields.io/badge/Tailwind-CSS-cyan?logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-green)]()

  <br />

  <img src="docs/images/hero_banner.png" alt="Gemini Bingo Hero" width="800" style="border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">

  <br />
  <br />

  <p align="center">
    <a href="#-características">Características</a> •
    <a href="#-capturas">Capturas</a> •
    <a href="#-instalación">Instalación</a> •
    <a href="#-tecnologías">Tecnologías</a>
  </p>
</div>

---

## 🚀 Sobre el Proyecto

**Gemini Bingo** lleva el clásico juego de salón a la web moderna. Olvídate de instalar aplicaciones o estar en la misma red WiFi. Gracias a **Firebase Realtime Database**, el Host y los Jugadores se sincronizan al milisegundo desde cualquier lugar del mundo.

Ideal para reuniones remotas, eventos familiares o streamings.

## ✨ Características

-   **🌐 Multiplayer Real:** Juega desde celulares, tablets o PC sin estar en la misma red.
-   **⚡ Sincronización Instantánea:** Bolas cantadas, cartones marcados y victorias en tiempo real.
-   **🎟️ Cartones Inteligentes:**
    -   Validación automática de victorias (Línea, Vertical, Diagonal, Plena).
    -   Auto-marcado (opcional) y detección de "Casi Gana" (1 to go).
-   **🛡️ Panel de Admin Robusto:**
    -   Control total del sorteo (Manual o Automático).
    -   Expulsión de jugadores (Kick).
    -   Límite de cartones configurable.
    -   Reseteo inteligente (guarda jugadores, limpia mesa).
-   **💾 Persistencia:** ¿Recargaste la página por error? ¡No pasa nada! Tu sesión y cartones se recuperan al instante.
-   **🎨 UI/UX Moderna:** Modo oscuro nativo, animaciones fluidas y diseño responsivo.

---

## 📸 Capturas

<div align="center">

|                           **Landing & Lobby**                           |                           **Panel de Jugador**                            |
| :---------------------------------------------------------------------: | :-----------------------------------------------------------------------: |
| <img src="docs/images/landing_page.png" width="400" alt="Landing Page"> | <img src="docs/images/player_mobile.png" width="250" alt="Vista Jugador"> |

|                   **Panel de Administrador (Host)**                   |                       **Alerta de Victoria**                       |
| :-------------------------------------------------------------------: | :----------------------------------------------------------------: |
| <img src="docs/images/admin_panel.png" width="600" alt="Admin Panel"> | <img src="docs/images/winner_modal.png" width="600" alt="Ganador"> |

</div>

---

## 🛠️ Instalación y Configuración

Sigue estos pasos para correr tu propia instancia del Bingo.

### Prerrequisitos

-   Node.js (v16 o superior)
-   Una cuenta de Google (para Firebase)

### 1. Clonar el repositorio

```bash
git clone [https://github.com/jjarroyo/gemini-bingo-multiplayer.git](https://github.com/jjarroyo/gemini-bingo-multiplayer.git)
cd gemini-bingo-multiplayer
npm install
```

💻 Tecnologías
Frontend: React 18 + TypeScript

Build Tool: Vite

Estilos: Tailwind CSS

Backend (Serverless): Firebase Realtime Database

Iconos: Lucide React

Notificaciones: React Hot Toast

<div align="center"> Hecho con ❤️ para divertirse en grupo. </div>
