package expo.modules.googlepay

import java.util.Currency

object PaymentParser {
  data class Result(val payment: Pair<Double, String>? = null, val reason: String? = null)
  /**
   * What the app stores: the EUR amount, or null when the alert is a payment
   * without a readable EUR amount (the user enters it by hand). Not captured
   * when [captured] is false; [reason] then explains the skip.
   */
  data class Capture(val captured: Boolean, val amount: Double? = null, val reason: String? = null)

  private val paid = Regex("\\b(paid|payment successful|payment complete[d]?|you spent|you sent|purchase(?: successful| at)|payment at|bezahlt|zahlung erfolgreich|zahlung bei|kauf bei|оплата|оплачено|покупка|вы заплатили|paiement effectué|vous avez payé)\\b", RegexOption.IGNORE_CASE)
  private val rejected = Regex("\\b(failed|declined|refund|refunded|received|request|requested|cashback|offer|pending|balance|fehlgeschlagen|abgelehnt|erstattung|erhalten|anfrage|ausstehend|guthaben|отклонено|отклонен[ао]?|отменен[ао]?|возврат|возвращено|получено|получен[ао]?|не выполнен[ао]?|ожидание|ожидает|кэшбэк|запрос|en attente|refusé|remboursé|remboursement|échoué|reçu|offre|solde)\\b", RegexOption.IGNORE_CASE)
  // These nouns can also be merchant names. Only exclude them from the status
  // check when they follow an explicit merchant preposition in a payment alert.
  private val merchantNoun = Regex("\\b(balance|offer|cashback|request|guthaben)\\b", RegexOption.IGNORE_CASE)
  private val merchant = Regex("\\b(?:at|bei|to|в|chez)\\s+[^\\n.,!?]+", RegexOption.IGNORE_CASE)
  private val heading = Regex("(?:Google\\s+(?:Wallet|Pay)|GPay):?", RegexOption.IGNORE_CASE)
  private val currencies = Currency.getAvailableCurrencies().map { it.currencyCode }.filter { it !in setOf("XXX", "XTS") }.sorted().joinToString("|")
  private val currency = "(?:(?<![A-Za-z])(?:$currencies)(?![A-Za-z])|€|\\$|£|₹|₽|₴)"
  // Case-sensitive: ISO codes are uppercase, and matching them case-insensitively
  // turns words such as "Top 10" or "all 24" into a second amount.
  private val amount = Regex("(?:($currency)[\\t ]*([0-9]+(?:[.,\\u00a0 ][0-9]+)*)|([0-9]+(?:[.,\\u00a0 ][0-9]+)*)[\\t ]*($currency))")
  // Wallet shows either a brand ("Visa •••• 1234") or the issuer's card name
  // ("DKB Visa ••1234", "Debit Mastercard ••1234"); the latter needs a mask.
  private val cardDetails = Regex(
    "(?:Visa|Mastercard|Master Card|Maestro|American Express|Amex)(?:[ \\t]+(?:Debit|Credit))?[ \\t]+(?:[•*…·xX]+[ \\t]*)?[0-9]{4}" +
      "|(?:[\\p{L}0-9&.'’ -]{1,40}?[ \\t]*)?(?:[•*…]{2,}|ending in|endet auf)[ \\t]*[0-9]{4}",
    RegexOption.IGNORE_CASE)
  private val cardSeparator = Regex("^(?:(?:with|using|mit)[ \\t]+|[·•|–—-][ \\t]*)", RegexOption.IGNORE_CASE)

  fun parse(rawText: String): Pair<Double, String>? = inspect(rawText).payment

  // The app only tracks EUR. Other currencies are still recognised so their
  // numbers are not mistaken for prices, but they never become an amount.
  fun capture(rawText: String): Capture {
    val result = inspect(rawText)
    result.payment?.let { (value, code) ->
      return if (code == "EUR") Capture(true, value) else Capture(true, null, "no_eur_amount")
    }
    if (result.reason == "no_amount" && paid.containsMatchIn(normalize(rawText))) return Capture(true, null, "no_amount")
    return Capture(false, reason = result.reason)
  }

  private fun normalize(rawText: String) =
    rawText.replace('\u202f', ' ').replace('\u00a0', ' ').replace(Regex("[\\u200e\\u200f\\u061c]"), "")

  fun inspect(rawText: String): Result {
    val text = normalize(rawText)
    val statusText = if (paid.containsMatchIn(text)) {
      merchant.replace(text) { match ->
        merchantNoun.replace(match.value) { noun ->
          if (noun.value.first().isUpperCase()) "merchant" else noun.value
        }
      }
    } else text
    if (rejected.containsMatchIn(statusText)) return Result(reason = "non_payment")
    val matches = amount.findAll(text).toList()
    if (matches.isEmpty()) return Result(reason = "no_amount")
    if (matches.any { text.substring(0, it.range.first).trimEnd().endsWith('-') }) return Result(reason = "negative_amount")
    val read = matches.map { readAmount(it) ?: return Result(reason = "invalid_amount") }
    // "$10.00 (€9.20)": a EUR amount beside a foreign one is the one charged.
    val payments = read.filter { it.second == "EUR" }.ifEmpty { read }.distinct()
    if (payments.size != 1) return Result(reason = "ambiguous_amount")
    if (!paid.containsMatchIn(text)) {
      val match = matches.first()
      val prefix = text.substring(0, match.range.first).trim()
      val suffix = text.substring(match.range.last + 1).trim()
      val amountAtMerchant = (prefix.isEmpty() || heading.matches(prefix)) &&
        Regex("^(?:at|bei|в|chez)\\s+\\S", RegexOption.IGNORE_CASE).containsMatchIn(suffix)
      // Wallet can put the amount in either title or body, with card details
      // beside it or on a separate line. Still require a separate merchant
      // line and a monetary line containing only an amount and optional card.
      val lines = text.lines().map { it.trim() }.filter { it.isNotEmpty() }.distinct()
        .filterNot { heading.matches(it) || cardDetails.matches(it) }
      val merchantLayout = lines.size == 2 && lines.count { isMonetaryLine(it) } == 1 &&
        lines.count { !amount.containsMatchIn(it) } == 1
      if (!amountAtMerchant && !merchantLayout) return Result(reason = "unrecognized_format")
    }
    return Result(payment = payments.single())
  }

  private fun isMonetaryLine(line: String): Boolean {
    val match = amount.find(line) ?: return false
    if (match.range.first != 0) return false
    val suffix = line.substring(match.range.last + 1).trim()
    if (suffix.isEmpty()) return true
    val card = cardSeparator.replaceFirst(suffix, "")
    return cardDetails.matches(card)
  }

  private fun readAmount(match: MatchResult): Pair<Double, String>? {
    val code = (match.groups[1]?.value ?: match.groups[4]!!.value).uppercase(java.util.Locale.ROOT)
    val currencyCode = when (code) { "€" -> "EUR"; "$" -> "USD"; "£" -> "GBP"; "₹" -> "INR"; "₽" -> "RUB"; "₴" -> "UAH"; else -> code }
    val fractionDigits = maxOf(2, Currency.getInstance(currencyCode).defaultFractionDigits)
    val raw = (match.groups[2]?.value ?: match.groups[3]!!.value).trim().replace(" ", "").replace("\u00a0", "")
    val decimal = when {
      raw.contains(',') && raw.contains('.') -> if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) ',' else '.'
      Regex(".*[,.][0-9]{1,$fractionDigits}$").matches(raw) -> raw.last { it == ',' || it == '.' }
      else -> null
    }
    val integer = if (decimal == null) raw else raw.substringBeforeLast(decimal)
    if (!Regex("(?:[0-9]+|[0-9]{1,3}(?:[,.][0-9]{3})+)").matches(integer)) return null
    if (decimal != null && !Regex("[0-9]{1,$fractionDigits}").matches(raw.substringAfterLast(decimal))) return null
    val normalized = if (decimal == null) raw.replace(",", "").replace(".", "") else {
      val index = raw.lastIndexOf(decimal)
      raw.substring(0, index).replace(",", "").replace(".", "") + "." + raw.substring(index + 1)
    }
    val value = normalized.toDoubleOrNull()?.takeIf { it.isFinite() && it > 0 } ?: return null
    return value to currencyCode
  }
}
