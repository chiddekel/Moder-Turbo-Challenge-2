//! The player's interface language, from the system's locale settings.

/// Languages the game is translated into (see src/turbo/i18n.js).
pub const SUPPORTED: [&str; 12] = [
    "en", "pl", "de", "es", "fr", "pt", "it", "tr", "ru", "zh", "ja", "ko",
];

/// The first supported language among the POSIX locale variables, in their
/// order of precedence: `LANGUAGE` (a `:` list), `LC_ALL`, `LC_MESSAGES`,
/// `LANG`. `var` reads one variable.
pub fn ui_language(var: impl Fn(&str) -> Option<String>) -> Option<&'static str> {
    let candidates = ["LANGUAGE", "LC_ALL", "LC_MESSAGES", "LANG"]
        .into_iter()
        .filter_map(&var)
        .flat_map(|v| v.split(':').map(str::to_owned).collect::<Vec<_>>());
    for value in candidates {
        // "tr_TR.UTF-8", "pt-BR", "zh_CN"; "C" and "POSIX" say nothing.
        let code = value
            .split(['_', '-', '.', '@'])
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        if let Some(found) = SUPPORTED.iter().find(|s| **s == code) {
            return Some(found);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with(vars: &[(&str, &str)]) -> Option<&'static str> {
        ui_language(|n| {
            vars.iter()
                .find(|(k, _)| *k == n)
                .map(|(_, v)| v.to_string())
        })
    }

    #[test]
    fn reads_posix_locales_in_order() {
        assert_eq!(with(&[("LANG", "tr_TR.UTF-8")]), Some("tr"));
        assert_eq!(
            with(&[("LANG", "de_DE.UTF-8"), ("LC_ALL", "ja_JP.UTF-8")]),
            Some("ja")
        );
        assert_eq!(
            with(&[("LANGUAGE", "xx:zh_CN"), ("LANG", "en_US.UTF-8")]),
            Some("zh")
        );
        assert_eq!(with(&[("LC_MESSAGES", "pt_BR.UTF-8")]), Some("pt"));
    }

    #[test]
    fn unknown_or_neutral_locales_give_none() {
        assert_eq!(with(&[("LANG", "C.UTF-8")]), None);
        assert_eq!(with(&[("LANG", "POSIX")]), None);
        assert_eq!(with(&[("LANG", "nl_NL.UTF-8")]), None);
        assert_eq!(with(&[]), None);
    }
}
