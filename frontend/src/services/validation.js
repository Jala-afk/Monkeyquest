// Monkey Quest - form validation rules shared by several screens.
// The server checks the same rules again - never trust the browser alone.

export function passwordProblem(password) {
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    return 'At least 8 characters with a letter and a number'
  if (password.length > 64) return 'At most 64 characters'
  return ''
}

export function usernameProblem(username) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return '3-20 letters, numbers or underscores'
  if (username.toLowerCase().startsWith('guest')) return "Names starting with 'guest' are reserved"
  return ''
}

export function emailProblem(email) {
  return /^\S+@\S+\.\S+$/.test(email) ? '' : 'Enter a valid email address'
}

export function answerProblem(answer) {
  return answer.trim().length >= 2 ? '' : 'Answer must be at least 2 characters'
}

/** 0-4 strength score for the password meter */
export function passwordStrength(password) {
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return score
}
