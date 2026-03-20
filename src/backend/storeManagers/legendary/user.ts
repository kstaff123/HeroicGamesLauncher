import { existsSync, readFileSync } from 'graceful-fs'

import { UserInfo } from 'common/types'
import { clearCache } from '../../utils'
import { logError, LogPrefix } from 'backend/logger'
import { userInfo as user } from 'os'
import { session } from 'electron'
import { runRunnerCommand as runLegendaryCommand } from './library'
import { LegendaryCommand } from './commands'
import { NonEmptyString } from './commands/base'
import { configStore } from 'backend/constants/key_value_stores'
import { join } from 'path'
import {
  ensureEpicProfilesInitialized,
  getActiveLegendaryConfigPath,
  updateActiveProfileDetails
} from './profiles'

function getActiveLegendaryUserInfoPath() {
  return join(getActiveLegendaryConfigPath(), 'user.json')
}

export class LegendaryUser {
  public static async login(
    authorizationCode: string
  ): Promise<{ status: 'done' | 'failed'; data: UserInfo | undefined }> {
    ensureEpicProfilesInitialized()
    const command: LegendaryCommand = {
      subcommand: 'auth',
      '--code': NonEmptyString.parse(authorizationCode)
    }

    const errorMessage = (
      error: string
    ): { status: 'failed'; data: undefined } => {
      logError(['Failed to login with Legendary:', error], LogPrefix.Legendary)

      return { status: 'failed', data: undefined }
    }

    try {
      const res = await runLegendaryCommand(command, {
        abortId: 'legendary-login',
        logMessagePrefix: 'Logging in'
      })

      if (res.stderr.includes('ERROR: Logging in ')) {
        return errorMessage(res.stderr)
      }

      if (res.error || res.abort) {
        return errorMessage(res.error ?? 'abort by user')
      }

      const userInfo = this.getUserInfo()
      return { status: 'done', data: userInfo }
    } catch (error) {
      return errorMessage(`${error}`)
    }
  }

  public static async logout() {
    ensureEpicProfilesInitialized()
    const command: LegendaryCommand = { subcommand: 'auth', '--delete': true }

    const res = await runLegendaryCommand(command, {
      abortId: 'legendary-logout',
      logMessagePrefix: 'Logging out'
    })

    if (res.error || res.abort) {
      logError(
        ['Failed to logout:', res.error ?? 'abort by user'],
        LogPrefix.Legendary
      )
      return
    }

    const ses = session.fromPartition('persist:epicstore')
    await ses.clearStorageData()
    await ses.clearCache()
    await ses.clearAuthCache()
    await ses.clearHostResolverCache()
    await ses.clearData()
    configStore.delete('userInfo')
    clearCache('legendary')
  }

  public static isLoggedIn() {
    ensureEpicProfilesInitialized()
    return existsSync(getActiveLegendaryUserInfoPath())
  }

  public static getUserInfo(): UserInfo | undefined {
    if (!LegendaryUser.isLoggedIn()) {
      configStore.delete('userInfo')
      return
    }
    try {
      const userInfoPath = getActiveLegendaryUserInfoPath()
      const userInfoContent = readFileSync(userInfoPath).toString()
      const userInfoObject = JSON.parse(userInfoContent)
      const info: UserInfo = {
        account_id: userInfoObject.account_id,
        displayName: userInfoObject.displayName,
        user: user().username
      }
      updateActiveProfileDetails({
        accountId: info.account_id,
        displayName: info.displayName
      })

      // Backward compatibility mirror for existing frontend logic
      configStore.set('userInfo', info)
      return info
    } catch (error) {
      logError(
        [
          `User info file corrupted, check ${getActiveLegendaryUserInfoPath()}. Error:`,
          error
        ],
        LogPrefix.Legendary
      )
      return
    }
  }
}
