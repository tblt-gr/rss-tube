import { expect, test, type Page } from '@playwright/test'
import { NO_STEP_USED, totpCodeAfter } from './totp'

const USERNAME = 'e2e-maintainer'
const PASSWORD = 'e2e-password-2026'

const LABEL = {
  username: "Nom d'utilisateur",
  password: 'Mot de passe',
  confirmPassword: 'Confirmer le mot de passe',
  otp: 'Code de vérification',
  recoveryCode: 'Code de récupération',
  secret: 'Clé secrète',
  codesSaved: "J'ai enregistré ces codes de récupération.",
}

const BUTTON = {
  createAccount: 'Créer le compte',
  signIn: 'Se connecter',
  enableTwoFactor: 'Activer la 2FA',
  confirm: 'Confirmer',
  close: 'Fermer',
  useRecoveryCode: 'Utiliser un code de récupération',
}

async function submitCredentials(page: Page) {
  await page.getByLabel(LABEL.username, { exact: true }).fill(USERNAME)
  await page.getByLabel(LABEL.password, { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: BUTTON.signIn }).click()
}

test('a fresh instance goes from first-run setup to a two-factor sign-in', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('rsstube_language', 'fr'))

  await test.step('the first visit lands on the setup form and creates the account', async () => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/setup$/)

    await page.getByLabel(LABEL.username, { exact: true }).fill(USERNAME)
    await page.getByLabel(LABEL.password, { exact: true }).fill(PASSWORD)
    await page.getByLabel(LABEL.confirmPassword, { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: BUTTON.createAccount }).click()

    await expect(page).toHaveURL(/\/login$/)
  })

  await test.step('the new account signs in with a password alone', async () => {
    await submitCredentials(page)
    await expect(page).toHaveURL('/')
  })

  const recoveryCodes: string[] = []
  let secret = ''
  let usedStep = NO_STEP_USED

  await test.step('the account settings enable two-factor authentication', async () => {
    await page.goto('/settings/account')

    await page.getByRole('button', { name: BUTTON.enableTwoFactor }).click()

    const enableDialog = page.getByRole('dialog', {
      name: "Activer l'authentification à deux facteurs",
    })
    secret = (
      await enableDialog.getByRole('group', { name: LABEL.secret }).locator('code').innerText()
    ).trim()
    expect(secret).not.toBe('')

    const setupCode = await totpCodeAfter(secret, NO_STEP_USED)
    usedStep = setupCode.step
    await enableDialog.getByLabel(LABEL.otp, { exact: true }).fill(setupCode.code)
    await enableDialog.getByRole('button', { name: BUTTON.confirm }).click()

    const recoveryDialog = page.getByRole('dialog', { name: 'Codes de récupération' })
    const codeItems = recoveryDialog.getByRole('listitem')
    await expect(codeItems.first()).toBeVisible()
    recoveryCodes.push(...(await codeItems.allInnerTexts()))
    expect(recoveryCodes.length).toBeGreaterThan(0)

    await recoveryDialog.getByLabel(LABEL.codesSaved).check()
    await recoveryDialog.getByRole('button', { name: BUTTON.close }).click()

    await expect(
      page.getByText("L'authentification à deux facteurs est activée sur votre compte."),
    ).toBeVisible()
  })

  await test.step('signing in now asks for a TOTP code', async () => {
    await page.goto('/logout')
    await expect(page).toHaveURL(/\/login$/)

    await submitCredentials(page)

    const otpField = page.getByLabel(LABEL.otp, { exact: true })
    await expect(otpField).toBeVisible()

    const loginCode = await totpCodeAfter(secret, usedStep)
    usedStep = loginCode.step
    await otpField.fill(loginCode.code)
    await page.getByRole('button', { name: BUTTON.signIn }).click()

    await expect(page).toHaveURL('/')
  })

  await test.step('a recovery code is accepted in place of the TOTP code', async () => {
    await page.goto('/logout')
    await expect(page).toHaveURL(/\/login$/)

    await submitCredentials(page)
    await expect(page.getByLabel(LABEL.otp, { exact: true })).toBeVisible()

    await page.getByRole('button', { name: BUTTON.useRecoveryCode }).click()
    await page.getByLabel(LABEL.recoveryCode, { exact: true }).fill(recoveryCodes[0].trim())
    await page.getByRole('button', { name: BUTTON.signIn }).click()

    // The toast is pushed before the redirect and auto-dismisses, so it has to be asserted first.
    await expect(
      page.getByText(/Vous vous êtes connecté avec un code de récupération/),
    ).toBeVisible()
    await expect(page).toHaveURL('/')
  })
})
