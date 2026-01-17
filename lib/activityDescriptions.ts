/**
 * Activity descriptions matching Pterodactyl panel translations.
 * This provides human-readable descriptions for activity events.
 */

type Properties = Record<string, unknown>

interface FilesProperty {
  from?: string
  to?: string
  0?: string | { from?: string; to?: string }
}

function getProperty(properties: Properties, key: string): string {
  const value = properties[key]
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return String(value)
}

function getNestedProperty(properties: Properties, path: string): string {
  const parts = path.split('.')
  let current: unknown = properties

  for (const part of parts) {
    if (current === null || current === undefined) return ''
    if (typeof current === 'object' && current !== null) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return ''
    }
  }

  if (current === null || current === undefined) return ''
  if (typeof current === 'string') return current
  if (typeof current === 'number') return String(current)
  return String(current)
}

const activityDescriptions: Record<
  string,
  string | ((props: Properties) => string)
> = {
  // Auth events
  'auth:fail': 'Failed log in',
  'auth:success': 'Logged in',
  'auth:password-reset': 'Password reset',
  'auth:reset-password': 'Requested password reset',
  'auth:checkpoint': 'Two-factor authentication requested',
  'auth:recovery-token': 'Used two-factor recovery token',
  'auth:token': 'Solved two-factor challenge',
  'auth:ip-blocked': (props) =>
    `Blocked request from unlisted IP address for ${getProperty(
      props,
      'identifier'
    )}`,
  'auth:sftp.fail': 'Failed SFTP log in',

  // User account events
  'user:account.email-changed': (props) =>
    `Changed email from ${getProperty(props, 'old')} to ${getProperty(
      props,
      'new'
    )}`,
  'user:account.password-changed': 'Changed password',
  'user:api-key.create': (props) =>
    `Created new API key ${getProperty(props, 'identifier')}`,
  'user:api-key.delete': (props) =>
    `Deleted API key ${getProperty(props, 'identifier')}`,
  'user:ssh-key.create': (props) =>
    `Added SSH key ${getProperty(props, 'fingerprint')} to account`,
  'user:ssh-key.delete': (props) =>
    `Removed SSH key ${getProperty(props, 'fingerprint')} from account`,
  'user:two-factor.create': 'Enabled two-factor auth',
  'user:two-factor.delete': 'Disabled two-factor auth',

  // Server events
  'server:reinstall': 'Reinstalled server',
  'server:console.command': (props) =>
    `Executed "${getProperty(props, 'command')}" on the server`,
  'server:power.start': 'Started the server',
  'server:power.stop': 'Stopped the server',
  'server:power.restart': 'Restarted the server',
  'server:power.kill': 'Killed the server process',

  // Backup events
  'server:backup.download': (props) =>
    `Downloaded the ${getProperty(props, 'name')} backup`,
  'server:backup.delete': (props) =>
    `Deleted the ${getProperty(props, 'name')} backup`,
  'server:backup.restore': (props) =>
    `Restored the ${getProperty(
      props,
      'name'
    )} backup (deleted files: ${getProperty(props, 'truncate')})`,
  'server:backup.restore-complete': (props) =>
    `Completed restoration of the ${getProperty(props, 'name')} backup`,
  'server:backup.restore-failed': (props) =>
    `Failed to complete restoration of the ${getProperty(
      props,
      'name'
    )} backup`,
  'server:backup.start': (props) =>
    `Started a new backup ${getProperty(props, 'name')}`,
  'server:backup.complete': (props) =>
    `Marked the ${getProperty(props, 'name')} backup as complete`,
  'server:backup.fail': (props) =>
    `Marked the ${getProperty(props, 'name')} backup as failed`,
  'server:backup.lock': (props) =>
    `Locked the ${getProperty(props, 'name')} backup`,
  'server:backup.unlock': (props) =>
    `Unlocked the ${getProperty(props, 'name')} backup`,

  // Database events
  'server:database.create': (props) =>
    `Created new database ${getProperty(props, 'name')}`,
  'server:database.rotate-password': (props) =>
    `Password rotated for database ${getProperty(props, 'name')}`,
  'server:database.delete': (props) =>
    `Deleted database ${getProperty(props, 'name')}`,

  // File events
  'server:file.compress': (props) => {
    const count = props.count as number | undefined
    const directory = getProperty(props, 'directory')
    const file = getProperty(props, 'file')
    if (count && count > 1) {
      return `Compressed ${count} files in ${directory}`
    }
    return `Compressed ${directory}${file}`
  },
  'server:file.read': (props) =>
    `Viewed the contents of ${getProperty(props, 'file')}`,
  'server:file.copy': (props) =>
    `Created a copy of ${getProperty(props, 'file')}`,
  'server:file.create-directory': (props) =>
    `Created directory ${getProperty(props, 'directory')}${getProperty(
      props,
      'name'
    )}`,
  'server:file.decompress': (props) =>
    `Decompressed ${getProperty(props, 'files')} in ${getProperty(
      props,
      'directory'
    )}`,
  'server:file.delete': (props) => {
    const count = props.count as number | undefined
    const directory = getProperty(props, 'directory')
    const files = props.files as FilesProperty | undefined
    if (count && count > 1) {
      return `Deleted ${count} files in ${directory}`
    }
    const fileName = files?.[0] || getNestedProperty(props, 'files.0')
    return `Deleted ${directory}${fileName}`
  },
  'server:file.download': (props) => `Downloaded ${getProperty(props, 'file')}`,
  'server:file.pull': (props) =>
    `Downloaded a remote file from ${getProperty(
      props,
      'url'
    )} to ${getProperty(props, 'directory')}`,
  'server:file.rename': (props) => {
    const count = props.count as number | undefined
    const directory = getProperty(props, 'directory')
    if (count && count > 1) {
      return `Renamed ${count} files in ${directory}`
    }
    const from = getNestedProperty(props, 'files.0.from')
    const to = getNestedProperty(props, 'files.0.to')
    return `Renamed ${directory}${from} to ${directory}${to}`
  },
  'server:file.write': (props) =>
    `Wrote new content to ${getProperty(props, 'file')}`,
  'server:file.upload': 'Began a file upload',
  'server:file.uploaded': (props) =>
    `Uploaded ${getProperty(props, 'directory')}${getProperty(props, 'file')}`,

  // SFTP events
  'server:sftp.denied': 'Blocked SFTP access due to permissions',
  'server:sftp.create': (props) => {
    const count = props.count as number | undefined
    const files = props.files as FilesProperty | undefined
    if (count && count > 1) {
      return `Created ${count} new files`
    }
    return `Created ${files?.[0] || getNestedProperty(props, 'files.0')}`
  },
  'server:sftp.write': (props) => {
    const count = props.count as number | undefined
    const files = props.files as FilesProperty | undefined
    if (count && count > 1) {
      return `Modified the contents of ${count} files`
    }
    return `Modified the contents of ${
      files?.[0] || getNestedProperty(props, 'files.0')
    }`
  },
  'server:sftp.delete': (props) => {
    const count = props.count as number | undefined
    const files = props.files as FilesProperty | undefined
    if (count && count > 1) {
      return `Deleted ${count} files`
    }
    return `Deleted ${files?.[0] || getNestedProperty(props, 'files.0')}`
  },
  'server:sftp.create-directory': (props) => {
    const count = props.count as number | undefined
    const files = props.files as FilesProperty | undefined
    if (count && count > 1) {
      return `Created ${count} directories`
    }
    return `Created the ${
      files?.[0] || getNestedProperty(props, 'files.0')
    } directory`
  },
  'server:sftp.rename': (props) => {
    const count = props.count as number | undefined
    if (count && count > 1) {
      return `Renamed or moved ${count} files`
    }
    const from = getNestedProperty(props, 'files.0.from')
    const to = getNestedProperty(props, 'files.0.to')
    return `Renamed ${from} to ${to}`
  },

  // Allocation events
  'server:allocation.create': (props) =>
    `Added ${getProperty(props, 'allocation')} to the server`,
  'server:allocation.notes': (props) =>
    `Updated the notes for ${getProperty(
      props,
      'allocation'
    )} from "${getProperty(props, 'old')}" to "${getProperty(props, 'new')}"`,
  'server:allocation.primary': (props) =>
    `Set ${getProperty(props, 'allocation')} as the primary server allocation`,
  'server:allocation.delete': (props) =>
    `Deleted the ${getProperty(props, 'allocation')} allocation`,

  // Schedule events
  'server:schedule.create': (props) =>
    `Created the ${getProperty(props, 'name')} schedule`,
  'server:schedule.update': (props) =>
    `Updated the ${getProperty(props, 'name')} schedule`,
  'server:schedule.execute': (props) =>
    `Manually executed the ${getProperty(props, 'name')} schedule`,
  'server:schedule.delete': (props) =>
    `Deleted the ${getProperty(props, 'name')} schedule`,

  // Task events
  'server:task.create': (props) =>
    `Created a new "${getProperty(props, 'action')}" task for the ${getProperty(
      props,
      'name'
    )} schedule`,
  'server:task.update': (props) =>
    `Updated the "${getProperty(props, 'action')}" task for the ${getProperty(
      props,
      'name'
    )} schedule`,
  'server:task.delete': (props) =>
    `Deleted a task for the ${getProperty(props, 'name')} schedule`,

  // Settings events
  'server:settings.rename': (props) =>
    `Renamed the server from ${getProperty(props, 'old')} to ${getProperty(
      props,
      'new'
    )}`,
  'server:settings.description': (props) =>
    `Changed the server description from ${getProperty(
      props,
      'old'
    )} to ${getProperty(props, 'new')}`,

  // Startup events
  'server:startup.edit': (props) =>
    `Changed the ${getProperty(props, 'variable')} variable from "${getProperty(
      props,
      'old'
    )}" to "${getProperty(props, 'new')}"`,
  'server:startup.image': (props) =>
    `Updated the Docker Image for the server from ${getProperty(
      props,
      'old'
    )} to ${getProperty(props, 'new')}`,

  // Subuser events
  'server:subuser.create': (props) =>
    `Added ${getProperty(props, 'email')} as a subuser`,
  'server:subuser.update': (props) =>
    `Updated the subuser permissions for ${getProperty(props, 'email')}`,
  'server:subuser.delete': (props) =>
    `Removed ${getProperty(props, 'email')} as a subuser`,
}

/**
 * Get a human-readable description for an activity event
 */
export function getActivityDescription(
  event: string,
  properties: Properties = {}
): string {
  const description = activityDescriptions[event]

  if (typeof description === 'function') {
    return description(properties)
  }

  if (typeof description === 'string') {
    return description
  }

  // Fallback: format the event name nicely
  return event.replace(/:/g, ' - ').replace(/\./g, ' ').replace(/_/g, ' ')
}

/**
 * Wrap property values with formatting for display
 * Matches the original Pterodactyl behavior of wrapping values in <strong> tags
 */
export function wrapProperties(value: unknown): unknown {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return value
  }

  if (Array.isArray(value)) {
    return value.map(wrapProperties)
  }

  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>
    return Object.keys(obj).reduce((acc, key) => {
      // Don't wrap count values
      if (key === 'count' || key.endsWith('_count')) {
        return { ...acc, [key]: obj[key] }
      }
      return { ...acc, [key]: wrapProperties(obj[key]) }
    }, {} as Record<string, unknown>)
  }

  return value
}
