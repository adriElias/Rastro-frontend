import '@testing-library/jest-dom/vitest'
import { initReactI18next } from 'react-i18next'
import { i18n, initializeI18n } from '@/i18n'

i18n.use(initReactI18next)
await initializeI18n()
