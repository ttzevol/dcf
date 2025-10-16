<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <RouterLink to="/" class="brand" aria-label="返回DCF估值主页">
        <img alt="DCF" class="brand-logo" src="@/assets/logo.svg" width="72" height="72" />
        <div class="brand-meta">
          <span class="brand-title">DCF估值工作台</span>
          <span class="brand-subtitle">专业级现金流折现分析界面</span>
        </div>
      </RouterLink>
      <nav class="app-nav" aria-label="主导航">
        <RouterLink to="/" class="nav-link">估值建模</RouterLink>
        <RouterLink to="/about" class="nav-link">关于</RouterLink>
      </nav>
    </header>

    <main class="app-content">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-height: calc(100vh - 64px);
}

.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px;
  border-radius: 20px;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  box-shadow: 0 18px 40px rgba(32, 41, 64, 0.08);
  position: sticky;
  top: 0;
  z-index: 10;
  backdrop-filter: blur(12px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 16px;
  text-decoration: none;
  color: inherit;
}

.brand-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.brand-title {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.brand-subtitle {
  font-size: 13px;
  color: rgba(60, 60, 60, 0.6);
}

.app-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nav-link {
  position: relative;
  padding: 8px 18px;
  border-radius: 999px;
  font-weight: 500;
  color: var(--color-text);
  text-decoration: none;
  transition: all 0.2s ease;
  border: 1px solid transparent;
  background: var(--color-background);
}

.nav-link.router-link-active {
  border-color: var(--primary);
  color: var(--primary);
  box-shadow: 0 10px 24px rgba(64, 158, 255, 0.18);
}

.nav-link:hover {
  border-color: var(--color-border-hover);
  transform: translateY(-1px);
}

.app-content {
  flex: 1;
  width: 100%;
}

@media (max-width: 768px) {
  .app-shell {
    gap: 20px;
  }

  .app-header {
    position: static;
    padding: 18px;
  }

  .brand-title {
    font-size: 18px;
  }

  .brand-subtitle {
    font-size: 12px;
  }

  .app-nav {
    width: 100%;
    justify-content: flex-start;
    gap: 8px;
  }

  .nav-link {
    flex: 1 1 auto;
    text-align: center;
  }
}

@media (prefers-color-scheme: dark) {
  .brand-subtitle {
    color: rgba(235, 235, 235, 0.6);
  }

  .app-header {
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.32);
    background: color-mix(in srgb, var(--color-background-soft) 85%, transparent);
  }

  .nav-link.router-link-active {
    box-shadow: 0 12px 30px rgba(64, 158, 255, 0.28);
  }
}
</style>
